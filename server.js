// ============================================
// DISCORD BOT SERVER - SIMPLE VERSION
// ============================================
const express = require('express');
const axios = require('axios');
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Your Google Apps Script URL (untuk akses Google Sheets)
const GAS_URL = "https://script.google.com/macros/s/YOUR_GAS_ID/exec";

// ============================================
// DISCORD INTERACTIONS ENDPOINT
// ============================================
app.post('/interactions', async (req, res) => {
  console.log("📨 Discord interaction received:", req.body.type);
  
  // PING/PONG (WAJIB untuk verifikasi)
  if (req.body.type === 1) {
    console.log("✅ Responding to PING");
    return res.json({ type: 1 }); // PONG response
  }
  
  // Handle Slash Commands
  if (req.body.type === 2) {
    const command = req.body.data.name;
    const options = req.body.data.options || [];
    
    console.log(`Command: ${command} by ${req.body.member?.user?.username}`);
    
    // Route commands
    switch (command) {
      case 'ping':
        return res.json({
          type: 4,
          data: { content: "🏓 Pong! Server is connected to Google Sheets." }
        });
        
      case 'genkey':
        return handleGenKey(options, req.body.member, res);
        
      case 'redeem':
        return handleRedeem(options, req.body.member, res);
        
      case 'checkkey':
        return handleCheckKey(options, res);
        
      case 'mykeys':
        return handleMyKeys(req.body.member, res);
        
      case 'stats':
        return handleStats(req.body.member, res);
        
      case 'help':
        return res.json({
          type: 4,
          data: {
            content: "**🤖 VIP KEY BOT**\n\n" +
                    "**Commands:**\n" +
                    "`/genkey durasi:7` - Generate key (admin)\n" +
                    "`/redeem key:VIP-XXX` - Redeem key\n" +
                    "`/checkkey key:VIP-XXX` - Check key status\n" +
                    "`/mykeys` - View your keys\n" +
                    "`/stats` - View statistics (admin)\n" +
                    "`/help` - Show this help",
            flags: 64 // Ephemeral
          }
        });
        
      default:
        return res.json({
          type: 4,
          data: { content: "❌ Unknown command" }
        });
    }
  }
});

// ============================================
// COMMAND HANDLERS (Forward ke GAS)
// ============================================
async function handleGenKey(options, member, res) {
  try {
    // Call your existing GAS
    const duration = options.find(o => o.name === 'durasi')?.value || 7;
    
    const gasResponse = await axios.get(GAS_URL, {
      params: {
        action: "genkey",
        durasi: duration,
        userid: member.user.id,
        admin: "true"
      }
    });
    
    res.json({
      type: 4,
      data: {
        content: `✅ Key generated!\nKey: \`${gasResponse.data.key}\`\nDuration: ${duration} days`,
        flags: 64
      }
    });
    
  } catch (error) {
    res.json({
      type: 4,
      data: { content: "❌ Error generating key" }
    });
  }
}

async function handleRedeem(options, member, res) {
  const key = options.find(o => o.name === 'key')?.value;
  
  if (!key) {
    return res.json({
      type: 4,
      data: { content: "❌ Please provide a key" }
    });
  }
  
  try {
    const gasResponse = await axios.get(GAS_URL, {
      params: {
        action: "login",
        key: key,
        userid: member.user.id
      }
    });
    
    if (gasResponse.data.success) {
      res.json({
        type: 4,
        data: {
          content: `✅ **KEY REDEEMED!**\n\n` +
                  `Key: \`${key}\`\n` +
                  `User: ${member.user.username}\n` +
                  `Remaining: ${Math.floor(gasResponse.data.remainingSeconds / 86400)} days`,
          flags: 0
        }
      });
    } else {
      res.json({
        type: 4,
        data: { content: `❌ ${gasResponse.data.error}` }
      });
    }
    
  } catch (error) {
    res.json({
      type: 4,
      data: { content: "❌ Error redeeming key" }
    });
  }
}

async function handleCheckKey(options, res) {
  const key = options.find(o => o.name === 'key')?.value;
  
  try {
    // Check key status from Google Sheets via GAS
    const gasResponse = await axios.get(GAS_URL, {
      params: {
        action: "check",
        key: key
      }
    });
    
    res.json({
      type: 4,
      data: {
        content: `🔍 **KEY STATUS**\n\n` +
                `Key: \`${key}\`\n` +
                `Status: ${gasResponse.data.status || "Unknown"}\n` +
                `User: ${gasResponse.data.user || "None"}\n` +
                `Expires: ${gasResponse.data.expiry || "Never"}`,
        flags: 64
      }
    });
    
  } catch (error) {
    res.json({
      type: 4,
      data: { content: "❌ Error checking key" }
    });
  }
}

async function handleMyKeys(member, res) {
  try {
    // Get user's keys from GAS
    const gasResponse = await axios.get(GAS_URL, {
      params: {
        action: "userkeys",
        userid: member.user.id
      }
    });
    
    if (gasResponse.data.keys && gasResponse.data.keys.length > 0) {
      let response = `📋 **YOUR KEYS** (${gasResponse.data.keys.length})\n\n`;
      gasResponse.data.keys.forEach((key, index) => {
        response += `${index + 1}. \`${key.code}\` - ${key.status} (${key.days} days)\n`;
      });
      
      res.json({
        type: 4,
        data: { content: response, flags: 64 }
      });
    } else {
      res.json({
        type: 4,
        data: { content: "📭 You don't have any keys yet.", flags: 64 }
      });
    }
    
  } catch (error) {
    res.json({
      type: 4,
      data: { content: "❌ Error fetching your keys" }
    });
  }
}

async function handleStats(member, res) {
  // Check if admin
  const ADMIN_ROLE_ID = "YOUR_ADMIN_ROLE_ID";
  
  if (!member.roles.includes(ADMIN_ROLE_ID)) {
    return res.json({
      type: 4,
      data: { content: "❌ Admin only!", flags: 64 }
    });
  }
  
  try {
    const gasResponse = await axios.get(GAS_URL, {
      params: { action: "stats" }
    });
    
    res.json({
      type: 4,
      data: {
        content: `📊 **STATISTICS**\n\n` +
                `Total Keys: ${gasResponse.data.total || 0}\n` +
                `Active: ${gasResponse.data.active || 0}\n` +
                `In Use: ${gasResponse.data.inuse || 0}\n` +
                `Expired: ${gasResponse.data.expired || 0}`,
        flags: 64
      }
    });
    
  } catch (error) {
    res.json({
      type: 4,
      data: { content: "❌ Error fetching stats" }
    });
  }
}

// ============================================
// ROOT ENDPOINT (Untuk testing)
// ============================================
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Discord Bot Server</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .status { background: #4CAF50; color: white; padding: 20px; border-radius: 10px; }
      </style>
    </head>
    <body>
      <div class="status">
        <h1>✅ Discord Bot Server is Running!</h1>
        <p>Use this URL in Discord Dev Portal:</p>
        <code>https://${req.headers.host}/interactions</code>
        <p><a href="https://discord.com/developers/applications" target="_blank">Setup in Discord</a></p>
      </div>
    </body>
    </html>
  `);
});

// ============================================
// START SERVER
// ============================================
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`🔗 Use this as Interactions Endpoint URL:`);
  console.log(`   https://your-codespace-url-${PORT}.preview.app.github.dev/interactions`);
});
