// src/models/VenueModel.ts
import type { Venue } from "@/database/types";

export class VenueModel implements Venue {
  readonly id: number;
  readonly name: string;
  readonly location: string;
  readonly sports: string[];
  readonly pricePerHour: number;
  readonly openTime: string;
  readonly closeTime: string;
  readonly courtCount: number;
  readonly bookingLink: string | null;
  readonly description: string | null;
  readonly photos: string[];

  constructor(data: Venue) {
    this.id = data.id;
    this.name = data.name;
    this.location = data.location;
    this.sports = [...data.sports];
    this.pricePerHour = data.pricePerHour;
    this.openTime = data.openTime;
    this.closeTime = data.closeTime;
    this.courtCount = data.courtCount;
    this.bookingLink = data.bookingLink;
    this.description = data.description;
    this.photos = [...data.photos];
  }

  static toMinutes(time: string): number {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  }

  getCourtNumbers(): number[] {
    return Array.from({ length: this.courtCount }, (_, i) => i + 1);
  }

  supportsSport(sport: string): boolean {
    return this.sports.includes(sport);
  }

  isValidCourt(courtNumber: number): boolean {
    return (
      Number.isInteger(courtNumber) &&
      courtNumber >= 1 &&
      courtNumber <= this.courtCount
    );
  }

  isWithinHours(startTime: string, endTime: string): boolean {
    return (
      startTime < endTime &&
      startTime >= this.openTime &&
      endTime <= this.closeTime
    );
  }

  getDurationHours(startTime: string, endTime: string): number {
    return (
      (VenueModel.toMinutes(endTime) - VenueModel.toMinutes(startTime)) / 60
    );
  }

  calculateTotal(startTime: string, endTime: string): number {
    const hours = this.getDurationHours(startTime, endTime);
    if (hours <= 0) return 0;
    return this.pricePerHour * hours;
  }
}
