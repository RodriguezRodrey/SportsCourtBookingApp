import type { NewVenue, Venue } from "@/database/types";
import { VenueRepository } from "@/repositories/VenueRepository";

function normalizeVenue(input: NewVenue): NewVenue {
  return {
    ...input,
    name: input.name.trim(),
    location: input.location.trim(),
    sports: input.sports.map((sport) => sport.trim()).filter(Boolean),
    openTime: input.openTime.trim(),
    closeTime: input.closeTime.trim(),
    bookingLink: input.bookingLink?.trim() || null,
    description: input.description?.trim() || null,
    photos: [...input.photos],
  };
}

function validateVenue(venue: NewVenue): void {
  if (!venue.name || !venue.location) {
    throw new Error("Venue name and location are required.");
  }

  if (venue.sports.length === 0) {
    throw new Error("Add at least one sport.");
  }

  if (venue.photos.length === 0) {
    throw new Error("Add at least one real venue photo.");
  }

  if (!Number.isFinite(venue.pricePerHour) || venue.pricePerHour < 0) {
    throw new Error("Price must be a valid non-negative number.");
  }

  if (!Number.isInteger(venue.courtCount) || venue.courtCount < 1) {
    throw new Error("Court count must be a whole number greater than zero.");
  }

  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (
    !validTime.test(venue.openTime) ||
    !validTime.test(venue.closeTime) ||
    venue.openTime >= venue.closeTime
  ) {
    throw new Error("Enter valid opening and closing times.");
  }
}

export class VenueService {
  constructor(
    private readonly repository: VenueRepository = new VenueRepository(),
  ) {}

  getVenues(search = "", sport = ""): Promise<Venue[]> {
    return this.repository.findAll(search, sport);
  }

  getVenueById(id: number): Promise<Venue | null> {
    return this.repository.findById(id);
  }

  async getAllSports(): Promise<string[]> {
    const venues = await this.repository.findAll();
    return [...new Set(venues.flatMap((venue) => venue.sports))].sort();
  }

  async createVenue(input: NewVenue): Promise<number> {
    const venue = normalizeVenue(input);
    validateVenue(venue);
    return this.repository.create(venue);
  }

  async updateVenue(id: number, input: NewVenue): Promise<void> {
    const venue = normalizeVenue(input);
    validateVenue(venue);
    await this.repository.update(id, venue);
  }

  deleteVenue(id: number): Promise<void> {
    return this.repository.delete(id);
  }
}
