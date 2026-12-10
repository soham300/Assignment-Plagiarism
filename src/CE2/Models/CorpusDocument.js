const mongoose = require('mongoose');

const corpusDocumentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  source: {
    type: String, 
    default: 'Internal Library'
  },
  rawText: {
    type: String,
    required: true
  },
  hashtext:{
    type:String,
    required:true,
    unique:true
  },
  fourGrams: {
    type: [String], 
    index: true     
  },
  wordCount: {
    type: Number,
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model('CorpusDocument', corpusDocumentSchema);