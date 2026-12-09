-- Condext database schema (MySQL / MariaDB)
CREATE DATABASE IF NOT EXISTS condext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE condext;

-- Private user accounts: email signup (username + email + password) OR Login with Instagram
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  email VARCHAR(160) NULL UNIQUE,
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  is_admin TINYINT(1) NOT NULL DEFAULT 0,  -- seeded owner, exempt from email verification
  password_hash VARCHAR(255) NULL,     -- NULL for Instagram-login accounts
  ig_user_id VARCHAR(40) NULL UNIQUE,  -- Instagram account id (Login with Instagram)
  ig_username VARCHAR(80) NULL,
  ig_access_token TEXT NULL,           -- long-lived Instagram token for official sync
  ig_token_expires_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One-time codes for email verification and password reset (15 min expiry, hashed)
CREATE TABLE IF NOT EXISTS auth_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  purpose VARCHAR(20) NOT NULL,        -- verify_email / reset_password
  code_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used TINYINT(1) NOT NULL DEFAULT 0,
  attempts INT NOT NULL DEFAULT 0,     -- wrong guesses; code dies after 5
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The business profile collected by the Setup Interview
CREATE TABLE IF NOT EXISTS business_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  business_name VARCHAR(120) NOT NULL,
  business_type VARCHAR(80) NOT NULL,
  custom_type VARCHAR(120) NULL,
  target_customers VARCHAR(255) NULL,
  city_area VARCHAR(120) NULL,
  tone VARCHAR(60) NULL,               -- Professional / Friendly / Fun (up to 2, comma separated)
  logo_path VARCHAR(255) NULL,
  color_primary VARCHAR(9) NULL,       -- #RRGGBB
  color_accent VARCHAR(9) NULL,
  platforms VARCHAR(30) NOT NULL DEFAULT 'instagram',  -- instagram / facebook / both
  instagram_url VARCHAR(255) NULL,
  instagram_username VARCHAR(80) NULL,
  facebook_url VARCHAR(255) NULL,
  posts_per_week TINYINT NOT NULL DEFAULT 3,
  language VARCHAR(20) NOT NULL DEFAULT 'english',     -- english / roman_urdu / mix
  setup_completed TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Services / products the business sells (from the interview)
CREATE TABLE IF NOT EXISTS business_services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  profile_id INT NOT NULL,
  name VARCHAR(160) NOT NULL,
  price VARCHAR(60) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  FOREIGN KEY (profile_id) REFERENCES business_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Snapshots of the Instagram account analysis / dashboard sync
CREATE TABLE IF NOT EXISTS instagram_snapshots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  profile_id INT NOT NULL,
  followers INT NULL,
  following INT NULL,
  posts_count INT NULL,
  avg_likes DECIMAL(10,1) NULL,
  avg_comments DECIMAL(10,1) NULL,
  reel_views INT NULL,                 -- public reel play counts, summed over recent reels
  posts_last_30d INT NULL,
  health_score TINYINT NULL,           -- 0-100
  findings JSON NULL,                  -- plain-language findings list
  best_post JSON NULL,                 -- {caption, likes, comments, url}
  content_mix JSON NULL,               -- {reels, photos, carousels}
  bio_has_link TINYINT(1) NULL,
  raw JSON NULL,
  synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (profile_id) REFERENCES business_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Content plans (draft / finalized / trashed)
CREATE TABLE IF NOT EXISTS plans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  profile_id INT NOT NULL,
  title VARCHAR(160) NOT NULL,
  plan_type VARCHAR(10) NOT NULL DEFAULT 'week',       -- week / month
  period_start DATE NULL,
  period_end DATE NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'draft',         -- draft / finalized
  deleted_at TIMESTAMP NULL,                           -- Trash: set = in trash (30 day auto-clean)
  finalized_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (profile_id) REFERENCES business_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Posts inside a plan
CREATE TABLE IF NOT EXISTS plan_posts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  plan_id INT NOT NULL,
  title VARCHAR(190) NULL,
  scheduled_date DATE NULL,
  idea TEXT NOT NULL,
  hook_line VARCHAR(255) NULL,         -- first-3-seconds hook (reels) / opening line
  trend_note VARCHAR(255) NULL,        -- the trend or proven format this idea rides
  category VARCHAR(40) NULL,           -- offer / tip / product / review / behind_scenes / occasion
  format VARCHAR(20) NOT NULL DEFAULT 'post',          -- post / carousel / reel / story
  status VARCHAR(14) NOT NULL DEFAULT 'suggested',     -- suggested / accepted / detailed / ready
  service_name VARCHAR(160) NULL,
  offer_text VARCHAR(255) NULL,
  exact_words VARCHAR(255) NULL,
  call_to_action VARCHAR(60) NULL,
  photo_path VARCHAR(255) NULL,
  caption TEXT NULL,
  design_path VARCHAR(255) NULL,
  design_template VARCHAR(20) NULL,    -- offer / tips / product
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
