import mysql from 'mysql2/promise'

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'amigo',
  password: process.env.MYSQL_PASSWORD || '123456',
  database: process.env.MYSQL_DATABASE || 'my_personal_website',
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
  decimalNumbers: true,
})

let initialized = false

export async function ensureDbInitialized() {
  if (initialized) return
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tables (
      id INT PRIMARY KEY AUTO_INCREMENT,
      tableNumber VARCHAR(64) NOT NULL,
      createdAt DATETIME NOT NULL,
      updatedAt DATETIME NOT NULL,
      qrcode_addr VARCHAR(255) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id INT PRIMARY KEY AUTO_INCREMENT,
      tableId INT NOT NULL,
      tableNumber VARCHAR(64) NOT NULL,
      start DATETIME NULL,
      end DATETIME NULL,
      status TINYINT NOT NULL,
      usedTime VARCHAR(64) NOT NULL DEFAULT '0分钟',
      createdAt DATETIME NOT NULL,
      updatedAt DATETIME NOT NULL,
      INDEX idx_tableId (tableId),
      CONSTRAINT fk_order_table FOREIGN KEY (tableId) REFERENCES tables(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  try {
    await pool.query('ALTER TABLE orders ADD COLUMN usedTime VARCHAR(64) NOT NULL DEFAULT "0分钟"')
  } catch (e) {
    // ignore if column already exists
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INT PRIMARY KEY AUTO_INCREMENT,
      openid VARCHAR(255) NOT NULL,
      type VARCHAR(64) NOT NULL,
      target VARCHAR(255) NOT NULL,
      targetId INT NULL,
      content TEXT NOT NULL,
      createdAt DATETIME NOT NULL,
      INDEX idx_openid (openid),
      INDEX idx_type (type),
      INDEX idx_target (target)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  // 动态管理员 openid 表（含昵称）
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      openid VARCHAR(255) PRIMARY KEY,
      nickname VARCHAR(255) NOT NULL DEFAULT '',
      createdAt DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  // 兼容旧表：补充 nickname 列
  try {
    await pool.query('ALTER TABLE admins ADD COLUMN nickname VARCHAR(255) NOT NULL DEFAULT ""')
  } catch (e) {
    // 列已存在则忽略
  }
  // 迁移：将原硬编码管理员 openid 写入数据库，保证现有管理员不丢失
  const legacyAdminOpenIds = [
    'wx_0b1eNQ0w3clSz73Wja1w3JzchP0eNQ0-',
    'wx_0f1r7T000tKsUW1n4d100EP0h90r7T0-',
    'wx_0f1iPh200VnmSW1IbC2009PrIl0iPh2I',
    'admin002'
  ]
  for (const oid of legacyAdminOpenIds) {
    try {
      await pool.query('INSERT IGNORE INTO admins (openid, nickname, createdAt) VALUES (?, "", NOW())', [oid])
    } catch (e) {
      // 忽略单条失败
    }
  }

  // ===== 全局账号与空间模块 =====
  // 全局账号：账号标识全局唯一，密码只存在这里
  await pool.query(`
    CREATE TABLE IF NOT EXISTS global_accounts (
      account_id VARCHAR(64) NOT NULL PRIMARY KEY,
      display_name VARCHAR(128) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  // 空间：管理员密码用哈希保存，空间 ID 对外暴露
  await pool.query(`
    CREATE TABLE IF NOT EXISTS spaces (
      id VARCHAR(16) NOT NULL PRIMARY KEY,
      name VARCHAR(128) NOT NULL,
      admin_password_hash VARCHAR(255) NOT NULL,
      creator_account_id VARCHAR(64) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_spaces_creator (creator_account_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  // 空间成员：一个账号可加入多个空间，每组状态独立
  await pool.query(`
    CREATE TABLE IF NOT EXISTS space_members (
      space_id VARCHAR(16) NOT NULL,
      account_id VARCHAR(64) NOT NULL,
      role VARCHAR(16) NOT NULL DEFAULT 'member',
      group_no INT NULL DEFAULT NULL,
      group_change_count INT NOT NULL DEFAULT 0,
      status VARCHAR(16) NOT NULL DEFAULT 'active',
      joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (space_id, account_id),
      INDEX idx_members_account (account_id),
      INDEX idx_members_space_status (space_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  // 会话：绑定账号标识与当前空间 ID
  await pool.query(`
    CREATE TABLE IF NOT EXISTS account_sessions (
      token VARCHAR(64) NOT NULL PRIMARY KEY,
      account_id VARCHAR(64) NOT NULL,
      space_id VARCHAR(16) NULL DEFAULT NULL,
      space_admin_granted TINYINT NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME NOT NULL,
      INDEX idx_sessions_account (account_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  // 加入链接：可设置是否需要管理员审批
  await pool.query(`
    CREATE TABLE IF NOT EXISTS join_links (
      token VARCHAR(64) NOT NULL PRIMARY KEY,
      space_id VARCHAR(16) NOT NULL,
      require_approval TINYINT NOT NULL DEFAULT 0,
      active TINYINT NOT NULL DEFAULT 1,
      created_by VARCHAR(64) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_join_links_space (space_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  // 导入名单：用于管理页展示“未加入名单”
  await pool.query(`
    CREATE TABLE IF NOT EXISTS import_roster (
      space_id VARCHAR(16) NOT NULL,
      account_id VARCHAR(64) NOT NULL,
      display_name VARCHAR(128) NOT NULL,
      PRIMARY KEY (space_id, account_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  // 分组与选题：所有记录带空间 ID，空间间互不干扰
  await pool.query(`
    CREATE TABLE IF NOT EXISTS space_topics (
      id INT PRIMARY KEY AUTO_INCREMENT,
      space_id VARCHAR(16) NOT NULL,
      title VARCHAR(200) NOT NULL,
      description TEXT NULL,
      max_groups INT NULL DEFAULT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_topics_space (space_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS space_groups (
      space_id VARCHAR(16) NOT NULL,
      group_no INT NOT NULL,
      group_name VARCHAR(128) NULL DEFAULT NULL,
      creator_account_id VARCHAR(64) NULL DEFAULT NULL,
      topic_id INT NULL DEFAULT NULL,
      PRIMARY KEY (space_id, group_no)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS group_candidates (
      space_id VARCHAR(16) NOT NULL,
      account_id VARCHAR(64) NOT NULL,
      display_name VARCHAR(128) NOT NULL,
      PRIMARY KEY (space_id, account_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS space_settings (
      space_id VARCHAR(16) NOT NULL PRIMARY KEY,
      max_group_members INT NULL DEFAULT NULL,
      max_groups INT NULL DEFAULT NULL,
      max_group_changes INT NULL DEFAULT NULL,
      group_rename_creator_only TINYINT NOT NULL DEFAULT 0,
      topic_select_creator_only TINYINT NOT NULL DEFAULT 0,
      current_activity_id INT NULL DEFAULT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS evaluation_activities (
      id INT PRIMARY KEY AUTO_INCREMENT,
      space_id VARCHAR(16) NOT NULL,
      name VARCHAR(200) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_by VARCHAR(64) NOT NULL,
      active TINYINT NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_activities_space (space_id, active)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS activity_group_snapshot (
      activity_id INT NOT NULL,
      space_id VARCHAR(16) NOT NULL,
      account_id VARCHAR(64) NOT NULL,
      group_no INT NULL DEFAULT NULL,
      PRIMARY KEY (activity_id, account_id),
      INDEX idx_snapshot_space (space_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS evaluations (
      space_id VARCHAR(16) NOT NULL,
      activity_id INT NOT NULL DEFAULT 0,
      rater_id VARCHAR(64) NOT NULL,
      ratee_id VARCHAR(64) NOT NULL,
      group_no INT NOT NULL,
      score INT NOT NULL,
      comment TEXT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      modified_by VARCHAR(64) NULL DEFAULT NULL,
      modified_at DATETIME NULL DEFAULT NULL,
      PRIMARY KEY (space_id, activity_id, rater_id, ratee_id),
      INDEX idx_evaluations_space_group (space_id, activity_id, group_no)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS score_change_logs (
      id INT PRIMARY KEY AUTO_INCREMENT,
      space_id VARCHAR(16) NOT NULL,
      activity_id INT NOT NULL DEFAULT 0,
      rater_id VARCHAR(64) NOT NULL,
      ratee_id VARCHAR(64) NOT NULL,
      old_score INT NOT NULL,
      new_score INT NOT NULL,
      operator_id VARCHAR(64) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_score_logs_space (space_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS super_admins (
      account_id VARCHAR(64) NOT NULL PRIMARY KEY,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `)
  // 兼容已有数据库：按需补齐新列，并把旧评价迁移到默认活动 ID 0
  const hasColumn = async (table: string, column: string): Promise<boolean> => {
    const rows = await pool.query(
      'SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
      [table, column]
    )
    return Number((rows[0] as any[])[0]?.n || 0) > 0
  }
  const ensureColumn = async (table: string, column: string, ddl: string) => {
    if (!(await hasColumn(table, column))) await pool.query(ddl)
  }
  await ensureColumn('space_members', 'group_change_count', 'ALTER TABLE space_members ADD COLUMN group_change_count INT NOT NULL DEFAULT 0')
  await ensureColumn('space_topics', 'max_groups', 'ALTER TABLE space_topics ADD COLUMN max_groups INT NULL DEFAULT NULL')
  await ensureColumn('space_groups', 'group_name', 'ALTER TABLE space_groups ADD COLUMN group_name VARCHAR(128) NULL DEFAULT NULL')
  await ensureColumn('space_groups', 'creator_account_id', 'ALTER TABLE space_groups ADD COLUMN creator_account_id VARCHAR(64) NULL DEFAULT NULL')
  await ensureColumn('evaluations', 'activity_id', 'ALTER TABLE evaluations ADD COLUMN activity_id INT NOT NULL DEFAULT 0')
  await ensureColumn('evaluations', 'modified_by', 'ALTER TABLE evaluations ADD COLUMN modified_by VARCHAR(64) NULL DEFAULT NULL')
  await ensureColumn('evaluations', 'modified_at', 'ALTER TABLE evaluations ADD COLUMN modified_at DATETIME NULL DEFAULT NULL')
  const pkRows = await pool.query(
    "SELECT COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'evaluations' AND CONSTRAINT_NAME = 'PRIMARY' ORDER BY ORDINAL_POSITION"
  )
  if (!(pkRows[0] as any[]).some((row: any) => row.COLUMN_NAME === 'activity_id')) {
    await pool.query('ALTER TABLE evaluations DROP PRIMARY KEY, ADD PRIMARY KEY (space_id, activity_id, rater_id, ratee_id)')
  }
  await pool.query(
    'INSERT INTO space_settings (space_id) SELECT s.id FROM spaces s WHERE NOT EXISTS (SELECT 1 FROM space_settings t WHERE t.space_id = s.id)'
  )

  const envSuperAdmins = String(process.env.SUPER_ADMIN_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
  for (const accountId of envSuperAdmins) {
    try {
      await pool.query('INSERT IGNORE INTO super_admins (account_id) VALUES (?)', [accountId])
    } catch (e) {
      // 忽略单条失败
    }
  }
  initialized = true
}

export async function query(sql: string, params: any[] = []) {
  await ensureDbInitialized()
  const [rows] = await pool.query(sql, params)
  return rows as any[]
}

export async function execute(sql: string, params: any[] = []) {
  await ensureDbInitialized()
  const [result] = await pool.execute(sql, params)
  return result as mysql.ResultSetHeader
}
