// AI endpoints. Inputs are validated here; model calls live in services/aiService.js.
import { asyncHandler } from '../utils/asyncHandler.js';
import { aiEnabled, parseSearchIntent, toAIError } from '../services/aiService.js';

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

export const MAX_QUERY_LENGTH = 200;

export const getAIStatus = (req, res) => {
  res.json({ success: true, enabled: aiEnabled() });
};

// "cheap road bike under 10k in pune" -> { keywords, category, maxPrice, location, sort, summary }
export const searchIntent = asyncHandler(async (req, res) => {
  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  if (!query) fail('Search text is required');
  if (query.length > MAX_QUERY_LENGTH) fail(`Search text cannot exceed ${MAX_QUERY_LENGTH} characters`);

  try {
    const intent = await parseSearchIntent(query);
    res.json({ success: true, intent });
  } catch (err) {
    throw toAIError(err);
  }
});
