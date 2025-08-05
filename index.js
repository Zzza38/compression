const compression = require("./compression");
const fs = require("fs");

let inputBuffer = fs.readFileSync("./test.txt");

fs.writeFileSync("compressed.hex", compression.compress(inputBuffer, 2));

let outputBuffer = fs.readFileSync("./compressed.hex");

fs.writeFileSync("original.txt", compression.decompress(outputBuffer));