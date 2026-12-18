-- These boards render their listings with JavaScript. The CSS selectors were checked against
-- the live job cards; the scraper needs its browser-rendered mode to see those cards.
UPDATE sources
SET selectors = CASE url
      WHEN 'https://www.bongthom.com/?lang=en' THEN '{
        "listItem": ".bt-list.job-list > li",
        "title": ".desc h5 span[title]",
        "link": "a[href]",
        "company": ".ellipsis-text",
        "renderJavascript": true
      }'::jsonb
      WHEN 'https://www.camhr.com/a/job' THEN '{
        "listItem": ".job-list .job-item",
        "title": "a.job-title",
        "link": "a.job-title",
        "company": ".company-name",
        "location": ".other-info span:nth-of-type(2)",
        "renderJavascript": true
      }'::jsonb
    END,
    status = 'pending',
    last_error = NULL
WHERE url IN ('https://www.bongthom.com/?lang=en', 'https://www.camhr.com/a/job');
