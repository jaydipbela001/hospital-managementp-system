import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

import mongoose from "mongoose";
import { Room, buildBeds } from "../src/models/Room.js";
import { Admission } from "../src/models/Admission.js";

const FLOORS = [
  { num: 1, label: "1st Floor" },
  { num: 2, label: "2nd Floor" },
  { num: 3, label: "3rd Floor" },
];

const ROOMS_TO_REMOVE = ["102", "202", "302", "HALL-1"];

const DEFAULT_ROOMS = FLOORS.flatMap(({ num, label }) => {
  const general = [
    {
      roomNumber: `${num}01`,
      ward: "GENERAL",
      floor: label,
      dailyRate: 800,
      bedCount: 30,
      beds: buildBeds(30),
    },
  ];
  const privates = Array.from({ length: 7 }, (_, i) => ({
    roomNumber: `${num}${String(i + 3).padStart(2, "0")}`,
    ward: "PRIVATE",
    floor: label,
    dailyRate: 1500,
    bedCount: 1,
    beds: buildBeds(1),
  }));
  const icus = Array.from({ length: 3 }, (_, i) => ({
    roomNumber: `${num}${String(i + 10).padStart(2, "0")}`,
    ward: "ICU",
    floor: label,
    dailyRate: 4000,
    bedCount: 1,
    beds: buildBeds(1),
  }));
  return [...general, ...privates, ...icus];
});

async function seedRooms() {
  try {
    const mongoUri = process.env.MONGODB_URI || "mongodb://localhost:27017/hms_db";
    await mongoose.connect(mongoUri);
    console.log("Connected to MongoDB for room seeding...");

    // Remove old extra general rooms and HALL-1, closing any active admissions on them
    const removedRooms = await Room.find({ roomNumber: { $in: ROOMS_TO_REMOVE } }).select("_id");
    if (removedRooms.length > 0) {
      const removedIds = removedRooms.map((r) => r._id);
      await Admission.deleteMany({ roomId: { $in: removedIds } });
      await Room.deleteMany({ _id: { $in: removedIds } });
      console.log(`Removed ${removedRooms.length} old rooms (${ROOMS_TO_REMOVE.join(", ")}).`);
    }

    for (const room of DEFAULT_ROOMS) {
      const existing = await Room.findOne({ roomNumber: room.roomNumber });
      if (!existing) {
        await Room.create({ ...room, status: "AVAILABLE" });
        continue;
      }

      // Upgrade 1-bed general rooms (101, 201, 301) to 30 beds while keeping any occupied B01
      if (room.bedCount === 30 && existing.beds.length < 30) {
        const beds = buildBeds(30);
        if (existing.status === "OCCUPIED") {
          beds[0].status = "OCCUPIED";
        }
        existing.bedCount = 30;
        existing.beds = beds;
        existing.status = "AVAILABLE";
        await existing.save();
      }
    }

    console.log(`Seeded ${DEFAULT_ROOMS.length} rooms across 3 floors (1x 30-bed General, 7x Private, 3x ICU per floor).`);
    process.exit(0);
  } catch (err) {
    console.error("Failed to seed rooms:", err);
    process.exit(1);
  }
}

seedRooms();
