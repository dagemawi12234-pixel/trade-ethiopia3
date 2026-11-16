
BEGIN;

-- Create a test employer
INSERT INTO users (telegram_id, role, name, contact)
VALUES (900000001, 'employer', 'Test Employer', 'test@example.com')
ON CONFLICT (telegram_id) DO NOTHING;

-- Create a verified test company
INSERT INTO companies (owner_id, name, details, verification_status)
SELECT id, 'Demo Technology Company',
       'A sample company for testing the Job Portal API.',
       'verified'
FROM users
WHERE telegram_id = 900000001
ON CONFLICT DO NOTHING;

-- Create a published test job
INSERT INTO jobs (
    company_id,
    title,
    description,
    category,
    location,
    work_type,
    salary_optional,
    status
)
SELECT
    id,
    'Junior Software Developer',
    'We are looking for a junior developer to join our team.',
    'Information Technology',
    'Addis Ababa',
    'Full-time',
    'Negotiable',
    'published'
FROM companies
WHERE name = 'Demo Technology Company'
AND verification_status = 'verified'
AND NOT EXISTS (
    SELECT 1 FROM jobs
    WHERE title = 'Junior Software Developer'
      AND company_id = companies.id
);

COMMIT;
