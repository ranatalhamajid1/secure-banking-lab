const net = require('net');

/**
 * On Render every request passes through Cloudflare and Render's own balancer,
 * so `req.ip` is an internal address shared by unrelated visitors. Cloudflare
 * puts the visitor's address in CF-Connecting-IP and refuses requests that
 * arrive with that header already set. X-Forwarded-For is only appended to,
 * so its first entries can be made up.
 *
 * Use this only where Cloudflare is always in front.
 */
module.exports = (req, res, next) => {
    const address = req.get('cf-connecting-ip');
    if (address && net.isIP(address)) {
        Object.defineProperty(req, 'ip', { value: address, configurable: true });
    }
    next();
};
