import { describe, it } from "node:test";
import assert from "node:assert";
import { Room, buildBeds } from "../src/models/Room.js";
import { Admission } from "../src/models/Admission.js";

describe("Rooms & Admissions Models", () => {
  it("validates Room defaults and uppercase roomNumber", () => {
    const room = new Room({
      roomNumber: "icu-1",
      ward: "ICU",
      dailyRate: 4500,
    });
    assert.strictEqual(room.roomNumber, "ICU-1");
    assert.strictEqual(room.status, "AVAILABLE");
    assert.strictEqual(room.dailyRate, 4500);
    assert.strictEqual(room.beds.length, 1);
    assert.strictEqual(room.beds[0].bedNumber, "B01");
  });

  it("builds 30 beds for a multi-bed hall", () => {
    const hall = new Room({
      roomNumber: "HALL-1",
      ward: "GENERAL",
      dailyRate: 800,
      bedCount: 30,
      beds: buildBeds(30),
    });
    assert.strictEqual(hall.beds.length, 30);
    assert.strictEqual(hall.beds[0].bedNumber, "B01");
    assert.strictEqual(hall.beds[29].bedNumber, "B30");
  });

  it("validates Admission defaults and required fields", () => {
    const adm = new Admission({
      admissionCode: "adm-2026-0001",
      patientId: "507f1f77bcf86cd799439011",
      roomId: "507f1f77bcf86cd799439012",
      reason: "Post-op observation",
    });
    assert.strictEqual(adm.admissionCode, "ADM-2026-0001");
    assert.strictEqual(adm.status, "ADMITTED");
    assert.strictEqual(adm.expectedDischargeAt, null);
    assert.strictEqual(adm.dischargedAt, null);
  });
});

