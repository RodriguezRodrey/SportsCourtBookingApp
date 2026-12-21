// src/models/BookingModel.ts
import type { Booking, BookingStatus } from "@/database/types";
import { VenueModel } from "./VenueModel";

export class BookingModel implements Booking {
  readonly id: number;
  readonly userId: number;
  readonly venueId: number;
  readonly venueName?: string;
  readonly courtNumber: number;
  readonly activity: string;
  readonly date: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly contactNumber: string;
  readonly totalPrice: number;
  readonly status: BookingStatus;
  readonly createdAt: string;

  constructor(data: Booking) {
    this.id = data.id;
    this.userId = data.userId;
    this.venueId = data.venueId;
    this.venueName = data.venueName;
    this.courtNumber = data.courtNumber;
    this.activity = data.activity;
    this.date = data.date;
    this.startTime = data.startTime;
    this.endTime = data.endTime;
    this.contactNumber = data.contactNumber;
    this.totalPrice = data.totalPrice;
    this.status = data.status;
    this.createdAt = data.createdAt;
  }

  getDurationHours(): number {
    return (
      (VenueModel.toMinutes(this.endTime) -
        VenueModel.toMinutes(this.startTime)) /
      60
    );
  }

  calculateTotal(pricePerHour: number): number {
    return pricePerHour * this.getDurationHours();
  }

  isUpcoming(now = Date.now()): boolean {
    if (this.status !== "confirmed") return false;
    const [year, month, day] = this.date.split("-").map(Number);
    const [hour, minute] = this.endTime.split(":").map(Number);
    return new Date(year, month - 1, day, hour, minute).getTime() > now;
  }

  canCancel(now = Date.now()): boolean {
    return this.isUpcoming(now);
  }

  overlaps(startTime: string, endTime: string): boolean {
    return this.startTime < endTime && startTime < this.endTime;
  }
}
