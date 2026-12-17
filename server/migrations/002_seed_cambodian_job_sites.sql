-- Starter job boards. These stay visible in Sources but need selectors configured
-- before the HTML scraper can collect listings from them.
INSERT INTO sources (name, kind, url, selectors, enabled, status, last_error)
VALUES
  (
    'Khmer24 Jobs',
    'html',
    'https://www.khmer24.com/en/jobs/',
    NULL,
    TRUE,
    'pending',
    'Needs setup: configure CSS selectors for this website.'
  ),
  (
    'BongThom Jobs',
    'html',
    'https://www.bongthom.com/?lang=en',
    NULL,
    TRUE,
    'pending',
    'Needs setup: configure CSS selectors for this website.'
  ),
  (
    'CamHR Jobs',
    'html',
    'https://www.camhr.com/a/job',
    NULL,
    TRUE,
    'pending',
    'Needs setup: configure CSS selectors for this website.'
  )
ON CONFLICT (url) DO NOTHING;
