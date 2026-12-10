const mongooes=require('mongoose');

const gramindex=new mongooes.Schema({
    gram:{
        type:String,
        required:true,
        unique:true
    },

    articles:[
        {
            type: mongooes.Schema.Types.ObjectId,
            ref:"CorpusDocument"
        }
    ]

})

module.exports=mongooes.model("GramIndex",gramindex)