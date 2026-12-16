const express = require('express');
const { Fido2Lib } = require("fido2-lib");
const cors = require('cors');
const { randomUUID, sign } = require('node:crypto');
const fs = require('fs');
const session = require("express-session");
const MemoryStore = require("memorystore")(session);

const requireAuth = require('./middleware/middleware.js');




// could also use one or more of the options below,
// which just makes the options calls easier later on:
const f2l = new Fido2Lib({
    timeout: 60000,
    rpId: "localhost",
    rpName: "My service",
    challengeSize: 128,
    attestation: "none",
    cryptoParams: [-7, -257],
    authenticatorAttachment: "platform",
    authenticatorRequireResidentKey: true,
    authenticatorUserVerification: "required"
});



const app = express();

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: new MemoryStore({
        checkPeriod: 12 * 60 * 60 * 1000 // 12 hrs
    }),
    cookie: { maxAge: 24 * 60 * 60 * 1000 } // 24 hrs
}));


app.use(cors({
    origin: "http://localhost:5174",
    credentials: true
}))
app.use(express.json());




const pendingRegistrations = new Map();
const pendingAuthentications =  new Map();



app.get('/session', (req, res) => {
    return res.status(200).json({
        authenticated: !!req.session.user
    })
})

app.post('/register/options', async (req, res) => {

    const registrationId = randomUUID();
    const registrationOptions = await f2l.attestationOptions();

    registrationOptions.user = {
        id: Buffer.from("user-001").toString("base64url"),
        name: "noah",
        displayName: "Noah"
    };

    registrationOptions.challenge = Buffer.from(registrationOptions.challenge).toString("base64url");

    pendingRegistrations.set(registrationId, registrationOptions.challenge);

    return res.json({registrationId: registrationId,
                     options: registrationOptions});
})

app.post('/register/verify', async (req, res) => {
    // Reject the request if the registration attempt doesn't exist, has expired 
    // or doesn't belong to the authorised session. Consume it before asynchronous verification to prevent reuse.


    const { currentRegistrationId, credential  } = req.body;

    credential.rawId = Uint8Array.from(Buffer.from(credential.rawId, "base64url")).buffer;

    // console.log("REGO ID: ", currentRegistrationId)
    // console.log("CREDENTIALS: ", credential)


    const challenge = pendingRegistrations.get(currentRegistrationId);

    

    if (!challenge) {
        return res.status(400).json({
            error: "This challenge could not be found in the pending registrations"
        })
    }

    
    


    const attestationExpectations = {
        challenge: challenge,
        origin: "http://localhost:5174",
        rpId: "localhost",
        factor: "first"
    }

    const regResult = await f2l.attestationResult(
        credential,
        attestationExpectations
    )

    const publicKey = regResult.authnrData.get("credentialPublicKeyPem");
    const credentialId = regResult.authnrData.get("credId");
    const counter = regResult.authnrData.get("counter");

    const encodedCredentialId = Buffer.from(credentialId).toString("base64url");

    const credentialsRaw = fs.readFileSync("credentials.json", "utf-8");

    const credentialArray = JSON.parse(credentialsRaw);

    credentialArray.push({
                                        userId: "user-001",
                                        credentialId: encodedCredentialId,
                                        publicKey: publicKey,
                                        counter: counter 
    })

    fs.writeFileSync("credentials.json", JSON.stringify(credentialArray, null, 2), "utf-8");

    pendingRegistrations.delete(currentRegistrationId);

    return res.status(204).send();

})

app.post('/login/options', async (req, res) => {
    const authenticationId = randomUUID();
    const authenticationOptions = await f2l.assertionOptions();

    authenticationOptions.challenge = Buffer.from(authenticationOptions.challenge).toString("base64url");

    pendingAuthentications.set(authenticationId, authenticationOptions.challenge);

    return res.json({
        authenticationId: authenticationId,
        options: authenticationOptions            
    });

})

app.post('/login/verify', async (req, res) => {
    
    const { currentAuthenticationId, credential } = req.body;

    credential.rawId = Uint8Array.from(Buffer.from(credential.rawId, "base64url")).buffer;

    const storedCredentials = JSON.parse(fs.readFileSync('credentials.json', 'utf-8'));
    const currentCredential = storedCredentials.find((storedCredential) => storedCredential.credentialId === credential.id);

    if (!currentCredential) {
        return res.status(401).json({error: "Authentication failed"})
    }

    const challenge = pendingAuthentications.get(currentAuthenticationId);

    if (!challenge) {
        return res.status(400).json({
            error: "This challenge could not be found in pending authentications"
        })
    }


    const assertionExpectations = {
        challenge: challenge,
        origin: "http://localhost:5174",
        rpId: "localhost",
        factor: "first",
        publicKey: currentCredential.publicKey,
        prevCounter: currentCredential.counter,
        userHandle: Buffer.from(currentCredential.userId).toString("base64url")
    }

    pendingAuthentications.delete(currentAuthenticationId);


    const authResult = await f2l.assertionResult(
        credential,
        assertionExpectations
    );

    // console.log(authResult.authnrData);

    currentCredential.counter = authResult.authnrData.get("counter");

    fs.writeFileSync("credentials.json", JSON.stringify(storedCredentials, null, 2), "utf-8");

    req.session.user = currentCredential.userId;
    return res.status(204).send();
})

app.get('/protected', requireAuth, (req, res) => {
    return res.status(200).json({ message: "You have access" })
})

app.post('/logout', async (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                error: "Could not destroy session"
            });
        }

        res.clearCookie("connect.sid");
        
        return res.status(204).send();
    });
});

app.listen(2026, () => {
    console.log("server is running mate")
    console.log("JWT secret loaded:", !!process.env.SESSION_SECRET);
});