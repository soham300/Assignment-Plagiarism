const {default:mongooes}=require("mongoose")


// const xyz = { filename: file.name, filesize: file.size, chunks: chunks };

const fileScema=new mongooes.Schema({
    email:{
        type:String,
        required:true,
        unique:true
    },

    filedetails:[
        {
            filename:String,
            filesize:Number,
            uploadedAt:{
                type:Date,
                default:Date.now
            },
            chunks:[
                {
                    text:String,
                    grams:[String]
                }
            ]
        }
    ],

    references:[
        {
            title:String,
            filename:String,
            text:String,
            wordCount:Number,
            savedAt:{
                type:Date,
                default:Date.now
            }
        }
    ]

})

const filedata=mongooes.model("filedata",fileScema)
module.exports=filedata