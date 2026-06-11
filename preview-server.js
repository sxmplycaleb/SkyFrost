const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = Number(process.env.PORT || 5175);

const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".md": "text/markdown; charset=utf-8"
};

const server = http.createServer((req, res) => {
    let requestPath = decodeURIComponent(req.url.split("?")[0]);

    if (requestPath === "/") {
        requestPath = "/index.html";
    }

    const filePath = path.resolve(root, requestPath.replace(/^\/+/, ""));

    if(!filePath.startsWith(root)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
    } 

    fs.readFile(filePath, (error, data) => {
        if (error) {
            res.writeHead(404);
            res.end("Not found");
            return;
        }       
        
        res.writeHead(200, {
            "Content-Type": types[path.extname(filePath)] || "application/octet-stream"
        });
        res.end(data);
    });
});

 module.exports = server;

 if (process.env.NODE_ENV !== 'production') {
    server.listen(port, "127.0.0.1", () => {
        console.log(`SkyFrost preview: http://127.0.0.1:${port}`);
    });
 }

