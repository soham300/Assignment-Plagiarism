const databasecontroller = require("../Models/CorpusDocument");
const gramindex = require("../Models/gramIndex");

// Plain helper function: fetches topic titles from CorpusDocument for matched IDs
async function getTopicsFromIds(articleIds) {
    if (!articleIds || articleIds.length === 0) {
        return { topics: [], topicMap: {} };
    }

    const docs = await databasecontroller
        .find({ _id: { $in: articleIds } }, "title source")
        .lean();

    const topicMap = {}; // { "6b0e594e...": "Introduction to Machine Learning" }
    const topics = docs.map((doc) => {
        const idStr = doc._id.toString();
        topicMap[idStr] = doc.title;

        return {
            articleId: idStr,
            title: doc.title,
            source: doc.source
        };
    });

    return { topics, topicMap };
}


const getcommonindex = async (req, res) => {
    try {
        const email = req.email;
        // Accepts "commonchunsk" from your current Postman body (or "data" later)
        const dataofuserchunks = req.body.commonchunsk || req.body.data;

        if (!email) {
            return res.status(400).json({
                success: false,
                message: "Email is required"
            });
        }

        if (!Array.isArray(dataofuserchunks) || dataofuserchunks.length === 0) {
            return res.status(400).json({
                success: false,
                message: "User chunks array is required"
            });
        }

        // 1. Get all matching 4-grams and their article IDs from GramIndex
        const matchedEntries = await gramindex
            .find({ gram: { $in: dataofuserchunks } }, "gram articles")
            .lean();

        
        const commonChunks = [];
        const uniqueArticleIds = new Set();
        const gramToArticleIds = {};

        for (const entry of matchedEntries) {
            commonChunks.push(entry.gram);
            gramToArticleIds[entry.gram] = entry.articles.map((id) => id.toString());

            for (const id of entry.articles) {
                uniqueArticleIds.add(id.toString());
            }
        }
        

        // 3. Call the helper function to resolve article IDs -> topic names
        const { topics, topicMap } = await getTopicsFromIds(
            Array.from(uniqueArticleIds)
        );

        // 4. Send the final response back to Postman / frontend
        return res.status(200).json({
            success: true,
            commonChunks,
            gramToArticleIds,
            topics,
            topicMap
        });
    } catch (error) {
        console.log("sidhu");
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Server error while matching chunks",
            error: error.message
        });
    }
};

module.exports = { getcommonindex };