import express from "express";
import mysql from "mysql2";
import { Sequelize, DataTypes } from "sequelize";
import "dotenv/config";


const app = express();
const PORT = 3000;

// CONNECTION
const connection = new Sequelize(
    process.env.DB,
    process.env.USER,
    process.env.PASSWORD,
    {
    host        : process.env.HOST || 'localhost',
    dialect     : "mysql",
    logging     : false
    }
);

connection.authenticate()
.then(() => console.log("DB terhubung !"))
.catch((err) => console.log('DB Error:', err.message ));

app.get("/", (req, res) => {
    res.send("OK");
});

app.listen(PORT, () => {
    console.log("Running On: http://localhost:" + PORT)
})