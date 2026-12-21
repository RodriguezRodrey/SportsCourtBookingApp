import type { NewVenue, Venue } from "@/database/types";
import { BaseRepository } from "./BaseRepository";

interface VenueRow {
  id: number;
  name: string;
  location: string;
  sports: string;
  price_per_hour: number;
  open_time: string;
  close_time: string;
  court_count: number;
  booking_link: string | null;
  description: string | null;
  photos: string;
}

function toVenue(row: VenueRow): Venue {
  return {
    id: row.id,
    name: row.name,
    location: row.location,
    sports: row.sports ? String(row.sports).split(",") : [],
    pricePerHour: row.price_per_hour,
    openTime: row.open_time,
    closeTime: row.close_time,
    courtCount: row.court_count,
    bookingLink: row.booking_link,
    description: row.description,
    photos: row.photos ? JSON.parse(row.photos) : [],
  };
}

export class VenueRepository extends BaseRepository {
  async findAll(search = "", sport = ""): Promise<Venue[]> {
    const db = await this.getDatabase();
    const like = `%${search.trim()}%`;

    const rows = await db.getAllAsync<VenueRow>(
      `SELECT * FROM venues
       WHERE (name LIKE ? OR location LIKE ?)
         AND (? = '' OR (',' || sports || ',') LIKE '%,' || ? || ',%')
       ORDER BY name`,
      [like, like, sport, sport],
    );

    return rows.map(toVenue);
  }

  async findById(id: number): Promise<Venue | null> {
    const db = await this.getDatabase();
    const row = await db.getFirstAsync<VenueRow>(
      "SELECT * FROM venues WHERE id = ?",
      [id],
    );

    return row ? toVenue(row) : null;
  }

  async create(venue: NewVenue): Promise<number> {
    const db = await this.getDatabase();
    const result = await db.runAsync(
      `INSERT INTO venues (name, location, sports, price_per_hour, open_time, close_time,
                           court_count, booking_link, description, photos)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        venue.name,
        venue.location,
        venue.sports.join(","),
        venue.pricePerHour,
        venue.openTime,
        venue.closeTime,
        venue.courtCount,
        venue.bookingLink,
        venue.description,
        JSON.stringify(venue.photos),
      ],
    );

    return result.lastInsertRowId;
  }

  async update(id: number, venue: NewVenue): Promise<void> {
    const db = await this.getDatabase();
    await db.runAsync(
      `UPDATE venues SET name=?, location=?, sports=?, price_per_hour=?, open_time=?,
              close_time=?, court_count=?, booking_link=?, description=?, photos=? WHERE id=?`,
      [
        venue.name,
        venue.location,
        venue.sports.join(","),
        venue.pricePerHour,
        venue.openTime,
        venue.closeTime,
        venue.courtCount,
        venue.bookingLink,
        venue.description,
        JSON.stringify(venue.photos),
        id,
      ],
    );
  }

  async delete(id: number): Promise<void> {
    const db = await this.getDatabase();
    await db.runAsync("DELETE FROM venues WHERE id = ?", [id]);
  }
}
