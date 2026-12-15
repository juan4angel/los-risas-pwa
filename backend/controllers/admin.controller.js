import { query } from '../config/database.js';
export async function dashboard(req,res,next) {
  try {
    const [users,chats,messages,memories]=await Promise.all([
      query('SELECT COUNT(*)::int AS count FROM users WHERE is_active=true'),
      query('SELECT COUNT(*)::int AS count FROM chats'),
      query('SELECT COUNT(*)::int AS count FROM messages'),
      query('SELECT COUNT(*)::int AS count FROM memories')
    ]);
    res.json({users:users.rows[0].count,chats:chats.rows[0].count,messages:messages.rows[0].count,memories:memories.rows[0].count});
  }catch(e){next(e);}
}
