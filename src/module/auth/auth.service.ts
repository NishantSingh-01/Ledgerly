import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createUser, findUserByEmail, findUserById } from "./auth.repository.js";
import type { LoginInput, RegisterInput } from "./auth.schema.js";
import { ApiError } from "../../utils/app-error.js";
import env from "../../config/env.js";

export async function registerUser(input: RegisterInput) {
    const normalizedEmail = input.email.trim().toLowerCase();

    const existingUser = await findUserByEmail(normalizedEmail);
    if (existingUser) {
        throw new ApiError(409, "Email already registered");
    }

    if (Buffer.byteLength(input.password, "utf8") > 72) {
        throw new ApiError(400, "Password is too long");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const user = await createUser({
        name: input.name,
        email: normalizedEmail,
        passwordHash,
    });

    return user;
}

export async function loginUser(input: LoginInput) {
    const normalizedEmail = input.email.trim().toLowerCase();

    const user = await findUserByEmail(normalizedEmail);
    if (!user) {
        throw new ApiError(401, "Invalid email or password");
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.password);
    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid email or password");
    }

    if (!env.JWT_SECRET) {
        throw new ApiError(500, "JWT_SECRET is not configured");
    }
    const token = jwt.sign(
        { sub: user.id, email: user.email },
        env.JWT_SECRET,
        { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
    );

    return {
        user: {
            id: user.id,
            email: user.email,
        },
        token,
    };
}
export async function getCurrentUser(userId: string) {
    const user = await findUserById(userId);

    if (!user) {
        throw new ApiError(401, "User no longer exists");
    }

    return user;
}