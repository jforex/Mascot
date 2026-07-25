// Server-side Circle client for user-controlled (claimer) wallets.
// Holds the API key — never import this in client components.
import { initiateUserControlledWalletsClient } from "@circle-fin/user-controlled-wallets";

export const circleUCW = initiateUserControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY!,
});

export const APP_ID = process.env.NEXT_PUBLIC_CIRCLE_APP_ID!;
