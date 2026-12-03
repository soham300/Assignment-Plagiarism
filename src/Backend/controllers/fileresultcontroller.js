const {fileResultData}=require("../Models/fileresultmodel")


const createfileresult=async (req,res)=>{
    try {
        const { email, filesprocesed } = req.body;

        console.log(req.body);

        const std = await fileResultData.create({
            email,
            filesprocesed
        });

        return res.status(201).json({
            message: "File structure created successfully",
            data: {
                id: std._id,
                email: std.email,
                filesprocesed: std.filesprocesed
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
}



const updatefileresult=async (req,res)=>{
    
    try{
        const {fileresult}=req.body;
        console.log("2. Request body received");
        console.log("3. Email:", req.email);
        if (!req.email) {
            return res.status(400).json({
                message: "Email was not found in the request"
            });
        }
        if (!Array.isArray(fileresult)) {
            return res.status(400).json({
                message: "fileresult must be an array"
            });
        }

        const updatedresult=await fileResultData.findOneAndUpdate(
            {email:req.email},
            {
                $setOnInsert: { email: req.email },
                $push:{
                    filesprocesed:fileresult
                }
            },

            {
                returnDocument:"after",
                runValidators:true,
                upsert:true
            }
        )    

        console.log("6. MongoDB update completed");

        if (!updatedresult) {
            return res.status(404).json({
                message: "File data not found for this user",
                email: req.email
            });
        }

        console.log("7. Sending success response");

        return res.status(200).json({
            message: "File data updated successfully",
            data: updatedresult
        });


    }
    catch(error){
        console.error("Update controller error:", error);

        return res.status(500).json({
            message: "Failed to update file data",
            error: error.message
        });
    }
}
const getfileresult = async (req, res) => {
    try {
        if (!req.email) {
            return res.status(400).json({
                message: "Email was not found in the request"
            });
        }

        const data = await fileResultData.find({ email: req.email });
        return res.status(200).json(data);
    } catch (error) {
        console.error("Get fileresult error:", error);
        return res.status(500).json({
            message: "Failed to fetch file results"
        });
    }
};

function findSessionIndex(list, rawIndex, sessionId) {
    if (!Array.isArray(list)) return -1;
    if (sessionId) {
        const byId = list.findIndex(
            (entry) =>
                (Array.isArray(entry) && entry[0]?.sessionId === sessionId) ||
                (!Array.isArray(entry) && entry?.sessionId === sessionId)
        );
        if (byId !== -1) return byId;
    }
    const num = Number(rawIndex);
    if (Number.isInteger(num) && num >= 0 && num < list.length) {
        return num;
    }
    return -1;
}

const updateStudentReview = async (req, res) => {
    try {
        if (!req.email) {
            return res.status(400).json({ message: "Email was not found in the request" });
        }
        const { rawIndex, sessionId, itemIndex = 0, studentName, verdict, remarks } = req.body || {};
        const doc = await fileResultData.findOne({ email: req.email });
        if (!doc || !Array.isArray(doc.filesprocesed)) {
            return res.status(404).json({ message: "Analysis history not found" });
        }

        const targetIdx = findSessionIndex(doc.filesprocesed, rawIndex, sessionId);
        if (targetIdx === -1) {
            return res.status(404).json({ message: "Analysis session not found" });
        }

        const entry = doc.filesprocesed[targetIdx];
        if (!Array.isArray(entry)) {
            return res.status(400).json({ message: "Invalid session format" });
        }

        const dataItems = [];
        entry.forEach((el, idx) => {
            if (el && !el.mode && (el.filenames || el.roundedscore !== undefined)) {
                dataItems.push({ el, idx });
            }
        });

        let targetEl = dataItems[Number(itemIndex)]?.el || null;
        if (studentName) {
            const byName = dataItems.find(
                ({ el }) => el.studentName === studentName || el.filenames?.[1] === studentName
            );
            if (byName) targetEl = byName.el;
        }

        if (!targetEl) {
            return res.status(404).json({ message: "Student submission entry not found" });
        }

        if (typeof verdict === "string") targetEl.verdict = verdict.slice(0, 60);
        if (typeof remarks === "string") targetEl.remarks = remarks.slice(0, 500);

        doc.markModified("filesprocesed");
        await doc.save();

        return res.status(200).json({
            message: "Review updated",
            verdict: targetEl.verdict || "",
            remarks: targetEl.remarks || "",
        });
    } catch (error) {
        console.error("Update student review error:", error);
        return res.status(500).json({ message: "Failed to save student review" });
    }
};

const renameSession = async (req, res) => {
    try {
        if (!req.email) {
            return res.status(400).json({ message: "Email was not found in the request" });
        }
        const { rawIndex, sessionId, title } = req.body || {};
        const doc = await fileResultData.findOne({ email: req.email });
        if (!doc || !Array.isArray(doc.filesprocesed)) {
            return res.status(404).json({ message: "Analysis history not found" });
        }

        const targetIdx = findSessionIndex(doc.filesprocesed, rawIndex, sessionId);
        if (targetIdx === -1) {
            return res.status(404).json({ message: "Analysis session not found" });
        }

        const cleanTitle = String(title || "").trim().slice(0, 120);
        const entry = doc.filesprocesed[targetIdx];
        if (Array.isArray(entry) && entry.length > 0) {
            if (entry[0] && entry[0].mode) {
                entry[0].title = cleanTitle;
            } else {
                entry.unshift({
                    mode: "students",
                    sessionId: sessionId || undefined,
                    createdAt: entry[0]?.analyzedAt || new Date().toISOString(),
                    title: cleanTitle,
                });
            }
        } else if (entry && typeof entry === "object") {
            entry.title = cleanTitle;
        }

        doc.markModified("filesprocesed");
        await doc.save();

        return res.status(200).json({ message: "Session renamed", title: cleanTitle });
    } catch (error) {
        console.error("Rename session error:", error);
        return res.status(500).json({ message: "Failed to rename analysis session" });
    }
};

const deleteSession = async (req, res) => {
    try {
        if (!req.email) {
            return res.status(400).json({ message: "Email was not found in the request" });
        }
        const rawIndex = req.body?.rawIndex ?? req.query?.rawIndex;
        const sessionId = req.body?.sessionId ?? req.query?.sessionId;
        const doc = await fileResultData.findOne({ email: req.email });
        if (!doc || !Array.isArray(doc.filesprocesed)) {
            return res.status(404).json({ message: "Analysis history not found" });
        }

        const targetIdx = findSessionIndex(doc.filesprocesed, rawIndex, sessionId);
        if (targetIdx === -1) {
            return res.status(404).json({ message: "Analysis session not found" });
        }

        doc.filesprocesed.splice(targetIdx, 1);
        doc.markModified("filesprocesed");
        await doc.save();

        return res.status(200).json({ message: "Session deleted" });
    } catch (error) {
        console.error("Delete session error:", error);
        return res.status(500).json({ message: "Failed to delete analysis session" });
    }
};

module.exports={createfileresult,updatefileresult,getfileresult,updateStudentReview,renameSession,deleteSession}
