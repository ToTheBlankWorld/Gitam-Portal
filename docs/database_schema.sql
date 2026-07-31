-- GitamRepo G-Repo Database Schema for Supabase
-- Version: 1.0.0
-- Last Updated: 2026-01-20

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- USERS & AUTHENTICATION
-- ============================================

-- Students table (main user table)
CREATE TABLE students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    registration_number VARCHAR(20) UNIQUE NOT NULL,
    email VARCHAR(255),
    full_name VARCHAR(255),
    profile_photo_url TEXT,
    phone VARCHAR(15),
    branch VARCHAR(100),
    section VARCHAR(10),
    batch_year INTEGER,
    campus VARCHAR(50) DEFAULT 'VSP', -- VSP, HYD, BLR, etc.
    current_semester INTEGER,
    cgpa DECIMAL(4, 2),
    sgpa DECIMAL(4, 2),
    
    -- Encrypted GITAM credentials (for background sync)
    gitam_password_encrypted TEXT,
    gitam_session_token TEXT,
    gitam_session_expires_at TIMESTAMP,
    
    -- GitamRepo specific
    is_premium BOOLEAN DEFAULT FALSE,
    premium_expires_at TIMESTAMP,
    notification_preferences JSONB DEFAULT '{"email": true, "push": true, "sms": false}',
    
    -- Metadata
    last_login_at TIMESTAMP,
    last_sync_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create index for faster lookups
CREATE INDEX idx_students_registration ON students(registration_number);
CREATE INDEX idx_students_branch ON students(branch);
CREATE INDEX idx_students_campus ON students(campus);

-- ============================================
-- ATTENDANCE TRACKING
-- ============================================

-- Courses table
CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_code VARCHAR(20) NOT NULL,
    course_name VARCHAR(255) NOT NULL,
    course_type VARCHAR(50), -- Program Core, Program Elective, University Core
    credits INTEGER DEFAULT 3,
    semester INTEGER,
    is_lab BOOLEAN DEFAULT FALSE,
    syllabus_url TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(course_code)
);

-- Student course enrollments
CREATE TABLE student_courses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    semester INTEGER NOT NULL,
    academic_year VARCHAR(10), -- e.g., "2025-26"
    faculty_name VARCHAR(255),
    faculty_id VARCHAR(50),
    section VARCHAR(10),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(student_id, course_id, academic_year)
);

-- Attendance records
CREATE TABLE attendance_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    class_date DATE NOT NULL,
    class_time TIME NOT NULL,
    status VARCHAR(10) NOT NULL CHECK (status IN ('Present', 'Absent', 'OD', 'Medical')),
    faculty_name VARCHAR(255),
    marked_at TIMESTAMP,
    synced_from_gitam BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(student_id, course_id, class_date, class_time)
);

-- Attendance summary (cached for performance)
CREATE TABLE attendance_summary (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    total_classes INTEGER DEFAULT 0,
    present_count INTEGER DEFAULT 0,
    absent_count INTEGER DEFAULT 0,
    od_count INTEGER DEFAULT 0,
    medical_count INTEGER DEFAULT 0,
    percentage DECIMAL(5, 2) DEFAULT 0,
    last_updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(student_id, course_id)
);

CREATE INDEX idx_attendance_student ON attendance_records(student_id);
CREATE INDEX idx_attendance_date ON attendance_records(class_date);

-- ============================================
-- ACADEMIC RESULTS
-- ============================================

-- Semester results
CREATE TABLE semester_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    semester INTEGER NOT NULL,
    sgpa DECIMAL(4, 2),
    credits_earned INTEGER,
    credits_attempted INTEGER,
    result_status VARCHAR(20) DEFAULT 'Pass', -- Pass, Fail, Detained
    published_at DATE,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(student_id, semester)
);

-- Subject-wise results
CREATE TABLE subject_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    semester INTEGER NOT NULL,
    internal_marks DECIMAL(5, 2),
    external_marks DECIMAL(5, 2),
    total_marks DECIMAL(5, 2),
    grade VARCHAR(5),
    grade_points DECIMAL(3, 1),
    credits INTEGER,
    result_status VARCHAR(20) DEFAULT 'Pass',
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(student_id, course_id, semester)
);

-- ============================================
-- TIMETABLE
-- ============================================

CREATE TABLE timetable (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room_number VARCHAR(50),
    faculty_name VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_timetable_student ON timetable(student_id);
CREATE INDEX idx_timetable_day ON timetable(day_of_week);

-- ============================================
-- ASSIGNMENTS & QUIZZES
-- ============================================

CREATE TABLE assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    due_date TIMESTAMP NOT NULL,
    max_marks INTEGER,
    assignment_type VARCHAR(50), -- Assignment, Quiz, Project, Lab
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE student_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    assignment_id UUID REFERENCES assignments(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'Pending', -- Pending, Submitted, Graded
    submitted_at TIMESTAMP,
    marks_obtained DECIMAL(5, 2),
    feedback TEXT,
    reminder_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(student_id, assignment_id)
);

-- ============================================
-- NOTIFICATIONS & REMINDERS
-- ============================================

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50), -- attendance, quiz, assignment, result, fee, general
    priority VARCHAR(20) DEFAULT 'normal', -- low, normal, high, urgent
    is_read BOOLEAN DEFAULT FALSE,
    action_url TEXT,
    scheduled_for TIMESTAMP,
    sent_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_notifications_student ON notifications(student_id);
CREATE INDEX idx_notifications_read ON notifications(is_read);

-- ============================================
-- FEES & PAYMENTS
-- ============================================

CREATE TABLE fee_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    fee_type VARCHAR(100), -- Tuition, Hostel, Exam, etc.
    amount DECIMAL(12, 2) NOT NULL,
    due_date DATE,
    paid_date DATE,
    payment_status VARCHAR(20) DEFAULT 'Pending', -- Pending, Paid, Overdue
    transaction_id VARCHAR(100),
    semester INTEGER,
    academic_year VARCHAR(10),
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- FACULTY
-- ============================================

CREATE TABLE faculty (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    faculty_id VARCHAR(50) UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    department VARCHAR(100),
    designation VARCHAR(100),
    phone VARCHAR(15),
    cabin_number VARCHAR(50),
    profile_photo_url TEXT,
    rating DECIMAL(3, 2) DEFAULT 0,
    total_reviews INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE faculty_reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    faculty_id UUID REFERENCES faculty(id) ON DELETE CASCADE,
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id),
    rating INTEGER CHECK (rating BETWEEN 1 AND 5),
    review_text TEXT,
    is_anonymous BOOLEAN DEFAULT TRUE,
    is_approved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(faculty_id, student_id, course_id)
);

-- ============================================
-- ACADEMIC CALENDAR
-- ============================================

CREATE TABLE academic_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    event_type VARCHAR(50), -- exam, holiday, deadline, event
    start_date DATE NOT NULL,
    end_date DATE,
    campus VARCHAR(50),
    branch VARCHAR(100),
    semester INTEGER,
    is_important BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_events_date ON academic_events(start_date);

-- ============================================
-- LEADERBOARD & GAMIFICATION
-- ============================================

CREATE TABLE student_rankings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    campus_rank INTEGER,
    branch_rank INTEGER,
    section_rank INTEGER,
    batch_rank INTEGER,
    total_students_campus INTEGER,
    total_students_branch INTEGER,
    total_students_section INTEGER,
    ranking_type VARCHAR(50) DEFAULT 'cgpa', -- cgpa, attendance, combined
    academic_year VARCHAR(10),
    semester INTEGER,
    calculated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(student_id, ranking_type, academic_year, semester)
);

-- ============================================
-- AI FEATURES (Chat History, Summaries)
-- ============================================

CREATE TABLE ai_chat_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id),
    message_role VARCHAR(20), -- user, assistant, system
    message_content TEXT NOT NULL,
    tokens_used INTEGER,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE document_summaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    document_name VARCHAR(255),
    document_url TEXT,
    summary TEXT,
    key_points JSONB,
    generated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- LINKEDIN & CAREER
-- ============================================

CREATE TABLE student_linkedin (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    linkedin_url TEXT,
    profile_score INTEGER,
    total_posts INTEGER,
    total_connections INTEGER,
    certifications_count INTEGER,
    last_synced_at TIMESTAMP,
    analysis_data JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(student_id)
);

CREATE TABLE placement_companies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_name VARCHAR(255) NOT NULL,
    logo_url TEXT,
    role_offered VARCHAR(255),
    package_lpa DECIMAL(5, 2),
    eligibility_criteria JSONB,
    registration_deadline DATE,
    drive_date DATE,
    campus VARCHAR(50),
    branch_eligible TEXT[], -- Array of eligible branches
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- RESUME & SKILLS
-- ============================================

CREATE TABLE student_resumes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    resume_url TEXT,
    ats_score INTEGER,
    feedback JSONB,
    analyzed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE skill_roadmaps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100), -- web-dev, ml, data-science, etc.
    roadmap_data JSONB NOT NULL, -- Contains structured roadmap
    difficulty VARCHAR(20),
    estimated_hours INTEGER,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- SYNC & AUDIT LOGS
-- ============================================

CREATE TABLE sync_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    sync_type VARCHAR(50), -- attendance, results, timetable, full
    status VARCHAR(20), -- success, failed, partial
    records_synced INTEGER,
    error_message TEXT,
    started_at TIMESTAMP,
    completed_at TIMESTAMP
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50),
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE semester_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE subject_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_chat_history ENABLE ROW LEVEL SECURITY;

-- Students can only access their own data
CREATE POLICY "Students can view own data" ON students
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Students can update own data" ON students
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Students can view own attendance" ON attendance_records
    FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Students can view own results" ON semester_results
    FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Students can view own timetable" ON timetable
    FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Students can view own notifications" ON notifications
    FOR ALL USING (student_id = auth.uid());

CREATE POLICY "Students can view own fees" ON fee_records
    FOR SELECT USING (student_id = auth.uid());

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

-- Function to update attendance summary
CREATE OR REPLACE FUNCTION update_attendance_summary()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO attendance_summary (student_id, course_id, total_classes, present_count, absent_count, percentage)
    SELECT 
        NEW.student_id,
        NEW.course_id,
        COUNT(*) as total_classes,
        COUNT(*) FILTER (WHERE status = 'Present') as present_count,
        COUNT(*) FILTER (WHERE status = 'Absent') as absent_count,
        ROUND((COUNT(*) FILTER (WHERE status = 'Present')::DECIMAL / NULLIF(COUNT(*), 0) * 100), 2) as percentage
    FROM attendance_records
    WHERE student_id = NEW.student_id AND course_id = NEW.course_id
    GROUP BY student_id, course_id
    ON CONFLICT (student_id, course_id)
    DO UPDATE SET
        total_classes = EXCLUDED.total_classes,
        present_count = EXCLUDED.present_count,
        absent_count = EXCLUDED.absent_count,
        percentage = EXCLUDED.percentage,
        last_updated_at = NOW();
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_attendance_summary
    AFTER INSERT OR UPDATE ON attendance_records
    FOR EACH ROW
    EXECUTE FUNCTION update_attendance_summary();

-- Function to update student CGPA
CREATE OR REPLACE FUNCTION calculate_cgpa()
RETURNS TRIGGER AS $$
DECLARE
    calculated_cgpa DECIMAL(4, 2);
BEGIN
    SELECT ROUND(
        SUM(sgpa * credits_earned)::DECIMAL / NULLIF(SUM(credits_earned), 0), 
        2
    ) INTO calculated_cgpa
    FROM semester_results
    WHERE student_id = NEW.student_id;
    
    UPDATE students 
    SET cgpa = calculated_cgpa, updated_at = NOW()
    WHERE id = NEW.student_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_calculate_cgpa
    AFTER INSERT OR UPDATE ON semester_results
    FOR EACH ROW
    EXECUTE FUNCTION calculate_cgpa();

-- Function to auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_students_updated_at
    BEFORE UPDATE ON students
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- ============================================
-- SAMPLE DATA INSERTS (for testing)
-- ============================================

-- Insert sample courses
INSERT INTO courses (course_code, course_name, course_type, credits, semester, is_lab) VALUES
('CLAD2031', 'Preparation for Campus Placement-2', 'Program Core', 2, 5, false),
('CSEN2031', 'Artificial Intelligence', 'Program Core', 3, 5, false),
('CSEN2031P', 'Artificial Intelligence Lab', 'Program Core', 1, 5, true),
('CSEN2071', 'Cryptography and Network Security', 'Program Core', 3, 5, false),
('CSEN2092', 'OOSE Based Application Development', 'Program Core', 3, 5, false),
('CSEN2092P', 'OOSE Based Application Development Lab', 'Program Core', 1, 5, true),
('CSEN3091', 'Digital Forensics', 'Program Elective', 3, 5, false),
('CSEN3091P', 'Digital Forensics Lab', 'Program Elective', 1, 5, true),
('CSEN4101', 'Information Security', 'Program Core', 3, 5, false),
('OPTS2001', 'Production and Operations Management', 'Open Elective', 3, 5, false)
ON CONFLICT (course_code) DO NOTHING;
