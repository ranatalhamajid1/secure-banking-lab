const jwt = require('jsonwebtoken');

exports.protect = (req, res, next) => {
    const token = req.cookies.token;

    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Refresh tokens and the temporary 2FA token share this secret,
        // so a valid signature alone does not prove a completed login.
        if (decoded.type !== 'access') {
            return res.status(401).json({ message: 'Not authorized, invalid token' });
        }

        req.user = decoded; // { id, role, type }
        next();
    } catch (err) {
        return res.status(401).json({ message: 'Not authorized, invalid token' });
    }
};