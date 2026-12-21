import {
  bookCourt,
  cancelBooking,
  getAllBookings,
  getBookingById,
  getBookingsByUser,
  getBookingsForVenueOnDate,
  rescheduleBooking,
  type BookingResult,
  type RescheduleResult,
} from "@/database/db";
import type { Booking, NewBooking } from "@/database/types";

export class BookingService {
  getBookingById(id: number): Promise<Booking | null> {
    return getBookingById(id);
  }

  getBookingsByUser(userId: number): Promise<Booking[]> {
    return getBookingsByUser(userId);
  }

  getAllBookings(): Promise<Booking[]> {
    return getAllBookings();
  }

  getBookingsForVenueOnDate(venueId: number, date: string): Promise<Booking[]> {
    return getBookingsForVenueOnDate(venueId, date);
  }

  createBooking(booking: NewBooking): Promise<BookingResult> {
    return bookCourt(booking);
  }

  rescheduleBooking(
    id: number,
    userId: number,
    changes: {
      courtNumber: number;
      date: string;
      startTime: string;
      endTime: string;
      totalPrice: number;
    },
  ): Promise<RescheduleResult> {
    return rescheduleBooking(id, userId, changes);
  }

  cancelBooking(id: number): Promise<void> {
    return cancelBooking(id);
  }
}

export const bookingService = new BookingService();
