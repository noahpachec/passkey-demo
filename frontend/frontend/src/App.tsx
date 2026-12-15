import { useEffect, useState } from 'react'

import './App.css'

function App() {
  const [regOptions, setRegOptions] = useState(null);
  const [authOptions, setAuthOptions] = useState(null);
  const [sessionStatus, setSessionStatus] = useState("Checking...")


  async function register() {
    try {
      const regOptionsResponse = await fetch('http://localhost:2026/register/options', {
        method: "POST"
      })
      if (!regOptionsResponse.ok) {
        throw new Error("Could not fulfil POST to 'http://localhost:2026/register/options'")
      }
      const result = await regOptionsResponse.json();

      setRegOptions(result)

      const options = PublicKeyCredential.parseCreationOptionsFromJSON(result.options);
      const credential = await navigator.credentials.create({
          publicKey: options
      })


      if (!credential) {
        throw new Error("Credential creation failed")
      }

      console.log(result)

      const registerVerifyResponse = await fetch('http://localhost:2026/register/verify', {
        method: "POST",
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          currentRegistrationId: result.registrationId,
          credential: credential
        })

      })

      if (!registerVerifyResponse.ok) {
        throw new Error("Could not fulfil POST to 'http://localhost:2026/register/verify'")

      }
    
    } catch (error) {
      console.error(error)
    }
  }

  async function authenticate() {
    try {
      const authOptionsResponse = await fetch('http://localhost:2026/login/options', {
        method: "POST"
      })

      if (!authOptionsResponse.ok) {
        throw new Error("Response is not okay from http://localhost:2026/login/options")
      }

      const result = await authOptionsResponse.json();

      const options = PublicKeyCredential.parseRequestOptionsFromJSON(result.options);

      const credential = await navigator.credentials.get({
        publicKey: options
      })

      if (!credential) {
        throw new Error("Authentication failed")
      }

      console.log(result.authenticationId);
      
      const loginVerifyResponse = await fetch('http://localhost:2026/login/verify', {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          currentAuthenticationId: result.authenticationId,
          credential: credential
        })
      })

      console.log(loginVerifyResponse);

      if (!loginVerifyResponse.ok) {
        throw new Error("Could not authenticate")
      }

      await checkSessionStatus();

    } catch (error) {
      console.error(error);
    }
  }

  async function checkSessionStatus() {
    try {
      const response = await fetch('http://localhost:2026/session', {
        credentials: "include"
      });


      const result = await response.json();

      setSessionStatus(result.authenticated ? "Authenticated" : "Unauthenticated");
    } catch (error) {
      console.error(error)
    }
  }

  async function getProtectedEndpoint() {
    try {

    } catch (error) {
      
    }
  }

  useEffect(() => {
    checkSessionStatus();
  }, []);


  return (
    <>
      <section id="center">
        <h1>Passkey Demonstration</h1>
        <button onClick={() => register()}>click to register</button>
        {regOptions && <pre className="counter">{JSON.stringify(regOptions, null, 2)}</pre>}

        <button onClick={() => authenticate()}>click to authenticate</button>
        {authOptions && <pre className="counter">{JSON.stringify(authOptions, null, 2)}</pre>}

        <p>Session Status: {sessionStatus ?? "Not authenticated"}</p>

        <h6>{}</h6>
      </section>
    </>
  )
}

export default App
