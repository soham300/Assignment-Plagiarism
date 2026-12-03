const mongoes = require("mongoose");
require("dotenv").config();
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
const connections = mongoes.connect(mongoUri);
connections.connection = connections;
connections.connections = connections;
module.exports = connections;
