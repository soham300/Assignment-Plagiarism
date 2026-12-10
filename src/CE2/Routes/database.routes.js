const express=require("express")

const databaserouter=express.Router()

const {getcommonindex}=require("../controllers/databasecontroller")

const {middleware,getemailfromtoken}=require("../Middleware/jsonwebtoken")

databaserouter.post("/database",middleware,getemailfromtoken,getcommonindex)
module.exports={databaserouter}

