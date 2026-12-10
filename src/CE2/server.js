const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express=require("express")
// C:\Users\Soham Luthra\OneDrive\Desktop\APSS\Assignment-Plagiarism\src\CE2\Config\db.js
const app=express()
// app.use(express.json())
const cors=require("cors")
require("dotenv").config();
const {connection}=require("./src/CE2/Config/db")   
const {router}=require("./src/CE2/Routes/user.routes")
const {filerouter}=require("./src/CE2/Routes/file.routes")
const {fileresultrouter}=require("./src/CE2/Routes/file.result.routes")
const {databaserouter}=require("./src/CE2/Routes/database.routes")

app.use(cors({
    origin: ["http://127.0.0.1:5500"," http://localhost:5174/"],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));


app.use(express.json())
app.use("/",router)
app.use("/",filerouter)
app.use("/",fileresultrouter)
app.use("/",databaserouter)

app.listen(8005,async()=>{
    try{
        await connection
        console.log("done")
    }
    catch{
        console.log("error")
    }
})




