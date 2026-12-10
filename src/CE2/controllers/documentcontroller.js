const path = require("path");
require("dns").setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config({ path: path.resolve(__dirname, "../../../.env") });
const CorpusDocument = require("../Models/CorpusDocument");
const crypto = require("crypto");
const { default: mongoose } = require("mongoose");
const GramIndex = require("../Models/gramIndex")



function converthash(text) {
    const normal = text.toLowerCase().replace(/\s+/g, " ").trim();
    return crypto.createHash("sha256").update(normal).digest("hex");
}


function generateFourGrams(chunk) {
    const text = typeof chunk === "string" ? chunk : chunk.text;

    if (!text) return [];

    const words = text
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, "")
        .trim()
        .split(/\s+/);


    const noofgrams = words.length - 4 + 1;

    if (noofgrams <= 0) return [];

    const grams = [];

    for (let i = 0; i < noofgrams; i++) {
        const gramvalue = words.slice(i, i + 4);
        grams.push(gramvalue.join(" "));
    }

    return { grams: Array.from(grams), wordCount: words.length };
}






async function addingdatatodatabases() {

    try {
        const jsondata = require("./documentdatabase.json"); // Already parsed as an array
        // const {fourGrams,wordCount}=generateFourGrams(jsondata.rawText);

        await mongoose.connect(process.env.MONGO_URI)
        const hashtext = await CorpusDocument.find({}, "hashtext").lean();
        const existinghash = new Set(hashtext.map((doc) => doc.hashtext));


        const newdata = [];
        for (const items of jsondata) {
            const { grams, wordCount } = generateFourGrams(items.rawText);
            const hash = converthash(items.rawText)
            // console.log(grmas)
            if (!existinghash.has(hash)) {
                newdata.push({
                    title: items.title,
                    source: items.source,
                    rawText: items.rawText,
                    hashtext: converthash(items.rawText),
                    fourGrams: grams,
                    wordCount: wordCount
                })
                existinghash.add(hash);
            }
        }

        console.log(newdata);



        if (newdata.length >= 1) {
            const saveddocs = await CorpusDocument.insertMany(newdata);


            console.log("added succesfully")

            const indexoperation = [];
            for (const doc of saveddocs) {
                for (const gram of doc.fourGrams) {
                    indexoperation.push({
                        updateOne: {
                            filter: { gram: gram },                 // Find this 4-gram card
                            update: { $addToSet: { articles: doc._id } }, // Add this article's ID
                            upsert: true                            // Create the card if it's new
                        }
                    });
                }
            }

            await GramIndex.bulkWrite(indexoperation)
        }
        else {
            console.log("data is already updated")
        }


    }
    catch (error) {
        console.log(error);
    }
    finally {
        await mongoose.disconnect();
    }
}

addingdatatodatabases();


