
const filedata = require("../Models/filemodel");

const createfiledata = async (req, res) => {
    try {
        const { email, filedetails } = req.body;

        console.log(req.body);

        const std = await filedata.create({
            email,
            filedetails
        });



        return res.status(201).json({
            message: "File structure created successfully",
            data: {
                id: std._id,
                email: std.email,
                filedetails: std.filedetails
            }
        });

    } catch (error) {
        console.error(error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "This email already exists."
            });
        }

        return res.status(500).json({
            message: "Failed to create file structure"
        });
    }
};


const updatefiledata = async (req, res) => {
    console.log("file data is sending its step")
    console.log("1. Update controller started");

    try {
        const { filedetails } = req.body;

        console.log("2. Request body received");
        console.log("3. Email:", req.email);
        console.log("4. Number of files:", 
            Array.isArray(filedetails) ? filedetails.length : "Not an array"
        );

        if (!req.email) {
            return res.status(400).json({
                message: "Email was not found in the request"
            });
        }

        if (!Array.isArray(filedetails)) {
            return res.status(400).json({
                message: "filedetails must be an array"
            });
        }

        // console.log("5. Starting MongoDB update");

        const updatedData = await filedata.findOneAndUpdate(
            { email: req.email },
            {
                $setOnInsert: { email: req.email },
                $push: {
                    filedetails: { $each: filedetails }
                }
            },
            {
                returnDocument: "after",
                runValidators: true,
                upsert: true
            }
        );

        // console.log("6. MongoDB update completed");

        if (!updatedData) {
            return res.status(404).json({
                message: "File data not found for this user",
                email: req.email
            });
        }

        // console.log("7. Sending success response");

        return res.status(200).json({
            message: "File data updated successfully",
            data: updatedData
        });

    } catch (error) {
        console.error("Update controller error:", error);

        return res.status(500).json({
            message: "Failed to update file data",
            error: error.message
        });
    }
};

const getfiledata = async (req, res) => {
    try {
        if (!req.email) {
            return res.status(400).json({
                message: "Email was not found in the request"
            });
        }

        const data = await filedata.find({ email: req.email });
        return res.status(200).json(data);
    } catch (error) {
        console.error("Get filedata error:", error);
        return res.status(500).json({
            message: "Failed to fetch file data"
        });
    }
};

const getReferences = async (req, res) => {
    try {
        if (!req.email) {
            return res.status(400).json({ message: "Email was not found in the request" });
        }
        const doc = await filedata.findOne({ email: req.email }, { references: 1 });
        return res.status(200).json({ references: Array.isArray(doc?.references) ? doc.references : [] });
    } catch (error) {
        console.error("Get references error:", error);
        return res.status(500).json({ message: "Failed to fetch saved references" });
    }
};

const saveReference = async (req, res) => {
    try {
        if (!req.email) {
            return res.status(400).json({ message: "Email was not found in the request" });
        }
        const { title, filename, text, wordCount } = req.body || {};
        if (!text || typeof text !== "string" || !text.trim()) {
            return res.status(400).json({ message: "Reference text is required" });
        }
        const entry = {
            title: String(title || filename || "Saved Reference").trim().slice(0, 120),
            filename: String(filename || "reference.txt").trim(),
            text,
            wordCount: Number(wordCount || text.trim().split(/\s+/).length),
            savedAt: new Date()
        };
        const updated = await filedata.findOneAndUpdate(
            { email: req.email },
            {
                $setOnInsert: { email: req.email, filedetails: [] },
                $push: { references: entry }
            },
            { returnDocument: "after", runValidators: true, upsert: true }
        );
        return res.status(200).json({ references: updated?.references || [] });
    } catch (error) {
        console.error("Save reference error:", error);
        return res.status(500).json({ message: "Failed to save reference" });
    }
};

const deleteReference = async (req, res) => {
    try {
        if (!req.email) {
            return res.status(400).json({ message: "Email was not found in the request" });
        }
        const { refId } = req.params;
        if (!refId) {
            return res.status(400).json({ message: "Reference ID is required" });
        }
        const updated = await filedata.findOneAndUpdate(
            { email: req.email },
            { $pull: { references: { _id: refId } } },
            { returnDocument: "after" }
        );
        return res.status(200).json({ references: updated?.references || [] });
    } catch (error) {
        console.error("Delete reference error:", error);
        return res.status(500).json({ message: "Failed to delete reference" });
    }
};

module.exports = {
    createfiledata,
    updatefiledata,
    getfiledata,
    getReferences,
    saveReference,
    deleteReference,
};
