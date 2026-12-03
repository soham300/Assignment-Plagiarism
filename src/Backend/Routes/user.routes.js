const express=require("express")

const router=express.Router()
const {middleware,getemailfromtoken}=require("../Middleware/jsonwebtoken")
const {createuser,getuserforlogin,getUsernameByEmail}=require("../controllers/usercontrollers")

router.post("/users",createuser)
router.post("/users/login",getuserforlogin)
router.get("/profile",(req,res,next)=>{
    if(req.baseUrl === "" && req.headers.accept && req.headers.accept.includes("text/html") && !req.headers.authorization){
        return next("router");
    }
    return next();
},middleware,getUsernameByEmail)  // this routes is checking that user is contains the valid token or not


module.exports={router}
