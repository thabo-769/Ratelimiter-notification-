# Rate Limiter Assessment

This project is my submission for the Uncommon.org Software Engineer Instructor Practical Assessment. It includes a working in-memory rate limiter with tests.

## Project Structure

- **Part 1**: In-memory rate limiter using a sliding window algorithm (plus a token bucket option). It supports custom time injection for testing, per-key isolation, and idle key cleanup.

## Running the Project

1. Copy `.env.example` to `.env` if you want to customize port or rate limits.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run tests:
   ```bash
   npm test
   ```
4. Start the server:
   ```bash
   npm run dev
   ```

## Endpoints

- `GET /health` - Checks server status and uptime.
- `GET /api/status` - Shows basic request and block statistics.
- `GET /api/rate-limit-test` - Tests the rate limiter with headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`).
