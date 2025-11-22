import crypto from 'crypto';

// Generate unique invite code
export function generateInviteCode() {
  return crypto.randomBytes(8).toString('hex'); // e.g., "a7f3c9d2e1b4"
}

// Create a new family group
export async function createFamilyGroup(pool, adminUserId, stripeSubscriptionId = null) {
  const inviteCode = generateInviteCode();
  
  try {
    // Create family group
    const groupResult = await pool.query(
      `INSERT INTO family_groups (admin_user_id, invite_code, max_members, stripe_subscription_id)
       VALUES ($1, $2, 5, $3)
       RETURNING id, invite_code`,
      [adminUserId, inviteCode, stripeSubscriptionId]
    );
    
    const familyGroupId = groupResult.rows[0].id;
    
    // Update admin user to be part of the family and mark as admin
    await pool.query(
      `UPDATE users 
       SET family_group_id = $1, is_family_admin = TRUE, tier = 'family'
       WHERE id = $2`,
      [familyGroupId, adminUserId]
    );
    
    return {
      familyGroupId,
      inviteCode: groupResult.rows[0].invite_code
    };
  } catch (error) {
    console.error('Error creating family group:', error);
    throw error;
  }
}

// Add member to family group via invite code
export async function joinFamilyGroup(pool, userId, inviteCode) {
  try {
    // Find the family group by invite code
    const groupResult = await pool.query(
      'SELECT id, max_members FROM family_groups WHERE invite_code = $1',
      [inviteCode]
    );
    
    if (groupResult.rows.length === 0) {
      return { success: false, error: 'Invalid invite code' };
    }
    
    const familyGroup = groupResult.rows[0];
    
    // Check current member count
    const memberCountResult = await pool.query(
      'SELECT COUNT(*) as count FROM users WHERE family_group_id = $1',
      [familyGroup.id]
    );
    
    const currentMembers = parseInt(memberCountResult.rows[0].count);
    
    if (currentMembers >= familyGroup.max_members) {
      return { success: false, error: 'Family group is full (max 5 members)' };
    }
    
    // Add user to family group
    await pool.query(
      `UPDATE users 
       SET family_group_id = $1, tier = 'family'
       WHERE id = $2`,
      [familyGroup.id, userId]
    );
    
    return { success: true, familyGroupId: familyGroup.id };
  } catch (error) {
    console.error('Error joining family group:', error);
    return { success: false, error: 'Failed to join family group' };
  }
}

// Get family group details
export async function getFamilyGroupDetails(pool, familyGroupId) {
  try {
    // Get group info
    const groupResult = await pool.query(
      `SELECT fg.*, u.email as admin_email
       FROM family_groups fg
       JOIN users u ON fg.admin_user_id = u.id
       WHERE fg.id = $1`,
      [familyGroupId]
    );
    
    if (groupResult.rows.length === 0) {
      return null;
    }
    
    const group = groupResult.rows[0];
    
    // Get all members
    const membersResult = await pool.query(
      `SELECT id, email, is_family_admin, created_at
       FROM users
       WHERE family_group_id = $1
       ORDER BY is_family_admin DESC, created_at ASC`,
      [familyGroupId]
    );
    
    return {
      ...group,
      members: membersResult.rows,
      currentMembers: membersResult.rows.length
    };
  } catch (error) {
    console.error('Error getting family group details:', error);
    return null;
  }
}

// Remove member from family group
export async function removeFamilyMember(pool, adminUserId, memberUserId) {
  try {
    // Verify admin owns the family group
    const adminResult = await pool.query(
      `SELECT family_group_id FROM users 
       WHERE id = $1 AND is_family_admin = TRUE`,
      [adminUserId]
    );
    
    if (adminResult.rows.length === 0) {
      return { success: false, error: 'Not authorized' };
    }
    
    const familyGroupId = adminResult.rows[0].family_group_id;
    
    // Remove member
    await pool.query(
      `UPDATE users 
       SET family_group_id = NULL, tier = 'free'
       WHERE id = $1 AND family_group_id = $2 AND is_family_admin = FALSE`,
      [memberUserId, familyGroupId]
    );
    
    return { success: true };
  } catch (error) {
    console.error('Error removing family member:', error);
    return { success: false, error: 'Failed to remove member' };
  }
}

// Cancel family group (when subscription is canceled)
export async function cancelFamilyGroup(pool, familyGroupId) {
  try {
    // Set all members back to free tier
    await pool.query(
      `UPDATE users 
       SET tier = 'free', family_group_id = NULL, is_family_admin = FALSE
       WHERE family_group_id = $1`,
      [familyGroupId]
    );
    
    // Delete the family group
    await pool.query(
      'DELETE FROM family_groups WHERE id = $1',
      [familyGroupId]
    );
    
    return { success: true };
  } catch (error) {
    console.error('Error canceling family group:', error);
    return { success: false, error: 'Failed to cancel family group' };
  }
}
