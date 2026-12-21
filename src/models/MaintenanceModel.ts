// src/models/MaintenanceModel.ts
import type { Maintenance } from "@/database/types";

export class MaintenanceModel implements Maintenance {
  readonly id: number;
  readonly venueId: number;
  readonly courtNumber: number | null;
  readonly date: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly reason: string | null;

  constructor(data: Maintenance) {
    this.id = data.id;
    this.venueId = data.venueId;
    this.courtNumber = data.courtNumber;
    this.date = data.date;
    this.startTime = data.startTime;
    this.endTime = data.endTime;
    this.reason = data.reason;
  }

  isWholeVenue(): boolean {
    return this.courtNumber === null;
  }

  appliesToCourt(courtNumber: number): boolean {
    return this.courtNumber === null || this.courtNumber === courtNumber;
  }

  overlaps(startTime: string, endTime: string): boolean {
    return this.startTime < endTime && startTime < this.endTime;
  }
}
