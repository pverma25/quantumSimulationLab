require("dotenv").config({ path: "../.env" });
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

const backupDir = path.join(__dirname, "../db_backup");

async function importDatabase() {
  try {
    if (!fs.existsSync(backupDir)) {
      console.error("Backup directory not found. Please place the exported JSON files in backend/db_backup/");
      process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to New MongoDB for Import...");

    const files = fs.readdirSync(backupDir).filter(file => file.endsWith('.json'));
    
    if (files.length === 0) {
      console.log("No JSON backup files found in db_backup folder.");
      process.exit(0);
    }

    for (let file of files) {
      const collectionName = file.replace('.json', '');
      const filePath = path.join(backupDir, file);
      
      const fileData = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(fileData);
      
      if (data.length > 0) {
        // Fix _id and other ObjectIds
        const formattedData = data.map(doc => {
          if (doc._id && doc._id.$oid) {
            doc._id = new mongoose.Types.ObjectId(doc._id.$oid);
          } else if (typeof doc._id === 'string' && doc._id.length === 24) {
            doc._id = new mongoose.Types.ObjectId(doc._id);
          }
          return doc;
        });

        // Drop the collection if it exists to avoid duplicate key errors
        const collections = await mongoose.connection.db.collections();
        const collectionExists = collections.map(c => c.collectionName).includes(collectionName);
        
        if (collectionExists) {
          await mongoose.connection.db.collection(collectionName).drop();
        }
        
        await mongoose.connection.db.collection(collectionName).insertMany(formattedData);
        console.log(`Imported ${formattedData.length} documents into ${collectionName} collection.`);
      }
    }

    console.log("Database import completed successfully!");
    process.exit(0);
  } catch (error) {
    console.error("Error importing database:", error);
    process.exit(1);
  }
}

importDatabase();
