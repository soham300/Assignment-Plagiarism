
const express=require("express")
const filerouter=express.Router()

const {
    createfiledata,
    updatefiledata,
    getfiledata,
    getReferences,
    saveReference,
    deleteReference,
} = require("../controllers/filecontroller")

const {middleware,getemailfromtoken}=require("../Middleware/jsonwebtoken")


filerouter.get("/filedata",middleware,getemailfromtoken,getfiledata)
filerouter.post("/filedata",createfiledata)
filerouter.put(
    "/filedata",middleware,getemailfromtoken,updatefiledata
);
filerouter.get("/references",middleware,getemailfromtoken,getReferences)
filerouter.post("/references",middleware,getemailfromtoken,saveReference)
filerouter.delete("/references/:refId",middleware,getemailfromtoken,deleteReference)
module.exports={filerouter}
