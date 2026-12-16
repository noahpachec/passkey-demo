
function requireAuth(req, res, next) {
    // Check whether the user is authenticated
    // Reject the request if they aren't
    // Otherwise, call next()

    if (req.session.user) {
        next()
    } else {
        return res.status(401).json({
            error: "Unauthenticated"
        })
    }
}

module.exports = requireAuth;