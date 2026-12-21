// src/models/UserModel.ts
import type { Role, User } from "@/database/types";

export class UserModel implements User {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly role: Role;
  readonly createdAt: string;

  constructor(data: User) {
    this.id = data.id;
    this.name = data.name;
    this.email = data.email;
    this.role = data.role;
    this.createdAt = data.createdAt;
  }

  isAdmin(): boolean {
    return this.role === "admin";
  }

  isRegularUser(): boolean {
    return this.role === "user";
  }
}
