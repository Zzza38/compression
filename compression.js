"use strict";
const log256 = (x) => Math.log2(x) / 8;

/**
 * Splits a given text into chunks of a specified size.
 *
 * @param {string} text - The text to be split into chunks.
 * @param {number} split - The size of each chunk.
 * @param {boolean} parse - Parse into UTF-8
 * @returns {string[]} An array of strings, where each string is a chunk of the original text.
 */
function chunkSplit(text, split, parse = false) {
    let splitString = [];
    for (let i = 0; i < text.length; i += split) {
        if (parse) { splitString.push(Buffer.from(text.substring(i, i + split), "hex").toString("utf8")) }
        else { splitString.push(text.substring(i, i + split)) };
        
    }
    return splitString;
}
/**
 * Splits a given text into chunks with how many times that chunk appears
 * 
 * @param {string} text - The text to count the chunks in
 * @param {number} split - The size of each chunk
 * @returns {Array[]} - The count of this chunk and the chunk itself
 */
function chunkCount(text, split) {
    const chunkedString = chunkSplit(text, split);
    const result = []; // Will store [count, chunk]

    chunkedString.forEach(chunk => {
        // Try to find the chunk in result
        const entry = result.find(item => item[1] === chunk);
        if (entry) {
            entry[0]++;
        } else {
            result.push([1, chunk]);
        }
    });

    return result;
}

/**
 * Compresses a string using chunks
 * 
 * @param {Buffer} buffer - The file to compress as a buffer
 * @param {Number} split - The chunks for compression
 * @returns {Buffer} - A buffer that you can write to a file in hex
 */
function compress(buffer, split) {
    let hex = buffer.toString("hex");
    let countedChunks = chunkCount(hex, split);
    let chunks = chunkSplit(hex, split);
    let dictionary = [];
    countedChunks.forEach((chunk) => {
        dictionary.push(chunk[1]);
    });
    let compressedChunks = "";
    let paddingCount = Math.ceil(log256(dictionary.length)) * 2;
    chunks.forEach((chunk) => {
        compressedChunks += dictionary.indexOf(chunk).toString(16).padStart(paddingCount, '0');
    });

    // Pad to always have an even number of characters
    let splitHex = dictionary[0].length.toString(16);
    if (splitHex.length % 2 !== 0) splitHex = '0' + splitHex;
    let dictionaryLengthHex = (dictionary.length * 2).toString(16);
    if (dictionaryLengthHex.length % 2 !== 0) dictionaryLengthHex = '0' + dictionaryLengthHex;
    let dictionaryHex = dictionary.join("");
    let compressedBuffer = `${splitHex}00${dictionaryLengthHex}00${dictionaryHex}${compressedChunks}`;
    return Buffer.from(compressedBuffer, "hex");
};

/**
 * Decompresses a file compressed using chunk compression
 * 
 * @param {Buffer} buffer - The compressed file as a buffer
 * @returns {Buffer} - The original file as a buffer
 */
function decompress(buffer) {
    let hex = buffer.toString("hex");
    let i = 0, split = "", dictionaryLength = "", dictionary = "", compressedChunks = "", cycle;
    // Split
    cycle = hexCycle(hex, i, "00");
    split = parseInt(cycle.finalHex, 16);
    i = cycle.i;
    // Dictionary Length
    cycle = hexCycle(hex, i, "00");
    dictionaryLength = parseInt(cycle.finalHex, 16);
    i = cycle.i++;
    // Dictionary
    cycle = hexCycle(hex, i, null, dictionaryLength);
    dictionary = chunkSplit(cycle.finalHex, split);
    i = cycle.i - 2;
    // Compressed Chunks
    cycle = hexCycle(hex, i);
    compressedChunks = chunkSplit(cycle.finalHex, Math.ceil(log256(dictionaryLength)) * 2);
    compressedChunks = hexParse(compressedChunks, "Number");

    let finalHex = "";
    compressedChunks.forEach(chunk => {
        finalHex += dictionary[chunk];
    });
    return Buffer.from(finalHex, "hex");
}
/**
 * Cycles through hex and outputs a value from i until a certain hex value is found
 * 
 * @param {String} hex - The hex to cycle through
 * @param {Number} index - The index to start from
 * @param {String} [byte = null] - The byte to stop at (can be omitted, doesn't work with bytes parameter)
 * @param {Number} [bytes = null] - How many bytes to cycle through (can be omitted, doesn't work with byte parameter)
 * @returns {Object} - The index and the final hex stored as { i: i, finalHex: finalHex }
 */
function hexCycle(hex, index, byte = null, bytes = null) {
    let i = index;
    let hexByte = Buffer.from(hex[i] + hex[i + 1], "hex").toString("hex");
    let finalHex = "";
    if (byte) {
        while (hexByte !== byte) {
            finalHex += hexByte;
            i += 2;
            if (i > hex.length - 3) return { i: i + 2, finalHex: finalHex };
            // hexByte = AA or 1F or 91 etc...
            hexByte = Buffer.from(hex[i] + hex[i + 1], "hex").toString("hex");
        }
    } else if (bytes) {
        while (i < index + bytes) {
            finalHex += hexByte;
            i += 2;
            if (i > hex.length - 3) return { i: i + 2, finalHex: finalHex };
            // hexByte = AA or 1F or 91 etc...
            hexByte = Buffer.from(hex[i] + hex[i + 1], "hex").toString("hex");
        }
    } else {
        while (true) {
            finalHex += hexByte;
            i += 2;
            if (i > hex.length - 3) return { i: i + 2, finalHex: finalHex };
            // hexByte = AA or 1F or 91 etc...
            hexByte = Buffer.from(hex[i] + hex[i + 1], "hex").toString("hex");
        }
    }

    return { i: i + 2, finalHex: finalHex };
}
/**
 * Parses an array of hex into another type
 * 
 * @param {Array} array - The array to parse
 * @param {String} parseType - The what the array contents should be parsed into 
 * @returns {Array} - The parsed array
 */
function hexParse(array, parseType) {
    array.forEach((element, i) => {
        if (parseType == "Number") { array[i] = parseInt(element, 16) }
        else { array[i] = Buffer.from(array[i]).toString(parseType) };
    });
    return array
}
module.exports = { chunkSplit, chunkCount, compress, decompress };