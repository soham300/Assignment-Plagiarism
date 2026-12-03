const express=require("express")
const fileresultrouter=express.Router();
const {middleware,getemailfromtoken}=require("../Middleware/jsonwebtoken")
const {
    createfileresult,
    updatefileresult,
    getfileresult,
    updateStudentReview,
    renameSession,
    deleteSession,
} = require("../Controllers/fileresultcontroller")

fileresultrouter.get("/fileresult",middleware,getemailfromtoken,getfileresult)
fileresultrouter.post("/fileresult",createfileresult)
fileresultrouter.put("/fileresult",middleware,getemailfromtoken,updatefileresult)
fileresultrouter.patch("/fileresult/review",middleware,getemailfromtoken,updateStudentReview)
fileresultrouter.patch("/fileresult/session",middleware,getemailfromtoken,renameSession)
fileresultrouter.delete("/fileresult/session",middleware,getemailfromtoken,deleteSession)

module.exports={fileresultrouter}