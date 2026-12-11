const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express=require("express")
// C:\Users\Soham Luthra\OneDrive\Desktop\APSS\Assignment-Plagiarism\src\CE2\Config\db.js
const app=express()
// app.use(express.json())
const cors=require("cors")
require("dotenv").config();
const {connection}=require("./Config/db")   
const {router}=require("./Routes/user.routes")
const {filerouter}=require("./Routes/file.routes")
const {fileresultrouter}=require("./Routes/file.result.routes")
const {databaserouter}=require("./Routes/database.routes")

app.use(cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));


app.use(express.json())
app.use("/",router)
app.use("/",filerouter)
app.use("/",fileresultrouter)
app.use("/",databaserouter)


const PORT = process.env.PORT || 8005;
app.listen(PORT,async()=>{
    try{
        await connection
        console.log("done")
    }
    catch{
        console.log("error")
    }
})




