const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data', 'leads.json');

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

function readLeads() {
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return [];
  }
}

function writeLeads(leads) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(leads, null, 2), 'utf8');
    return true;
  } catch (error) {
    return false;
  }
}

app.get('/api/leads', (req, res) => {
  try {
    let leads = readLeads();
    
    const { responsible, status, priority } = req.query;
    
    if (responsible) {
      leads = leads.filter(lead => lead.responsible === responsible);
    }
    
    if (status) {
      leads = leads.filter(lead => lead.status === status);
    }
    
    if (priority) {
      leads = leads.filter(lead => lead.priority === priority);
    }
    
    leads.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    
    res.json({ success: true, data: leads });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取线索列表失败' });
  }
});

app.get('/api/leads/stats', (req, res) => {
  try {
    const leads = readLeads();
    
    const stats = {
      total: leads.length,
      byStatus: {},
      byPriority: {},
      byResponsible: {}
    };
    
    leads.forEach(lead => {
      stats.byStatus[lead.status] = (stats.byStatus[lead.status] || 0) + 1;
      stats.byPriority[lead.priority] = (stats.byPriority[lead.priority] || 0) + 1;
      stats.byResponsible[lead.responsible] = (stats.byResponsible[lead.responsible] || 0) + 1;
    });
    
    res.json({ success: true, data: stats });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取统计数据失败' });
  }
});

app.get('/api/leads/filters', (req, res) => {
  try {
    const leads = readLeads();
    
    const filters = {
      responsible: [],
      status: [],
      priority: []
    };
    
    leads.forEach(lead => {
      if (!filters.responsible.includes(lead.responsible)) {
        filters.responsible.push(lead.responsible);
      }
      if (!filters.status.includes(lead.status)) {
        filters.status.push(lead.status);
      }
      if (!filters.priority.includes(lead.priority)) {
        filters.priority.push(lead.priority);
      }
    });
    
    filters.responsible.sort();
    
    res.json({ success: true, data: filters });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取筛选选项失败' });
  }
});

app.get('/api/leads/:id', (req, res) => {
  try {
    const leads = readLeads();
    const lead = leads.find(l => l.id === req.params.id);
    
    if (!lead) {
      return res.status(404).json({ success: false, message: '线索不存在' });
    }
    
    res.json({ success: true, data: lead });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取线索详情失败' });
  }
});

app.post('/api/leads', (req, res) => {
  try {
    console.log('POST /api/leads 请求体:', req.body);
    
    const { customerName, source, priority, status, progress, responsible, nextFollowUp } = req.body;
    
    if (!customerName || !source || !priority || !status || !responsible) {
      console.log('验证失败 - 缺少必填字段');
      return res.status(400).json({ success: false, message: '请填写所有必填字段' });
    }
    
    const leads = readLeads();
    console.log('当前线索数量:', leads.length);
    
    const newLead = {
      id: Date.now().toString(),
      customerName,
      source,
      priority,
      status,
      progress: progress || '',
      responsible,
      nextFollowUp: nextFollowUp || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    console.log('新线索数据:', newLead);
    
    leads.push(newLead);
    
    if (!writeLeads(leads)) {
      console.log('写入文件失败');
      return res.status(500).json({ success: false, message: '保存线索失败' });
    }
    
    console.log('线索创建成功');
    res.json({ success: true, data: newLead, message: '线索创建成功' });
  } catch (error) {
    console.error('创建线索错误:', error);
    res.status(500).json({ success: false, message: '创建线索失败: ' + error.message });
  }
});

app.put('/api/leads/:id', (req, res) => {
  try {
    console.log('PUT /api/leads/:id 请求体:', req.body);
    console.log('更新ID:', req.params.id);
    
    const { customerName, source, priority, status, progress, responsible, nextFollowUp } = req.body;
    
    if (!customerName || !source || !priority || !status || !responsible) {
      console.log('验证失败 - 缺少必填字段');
      return res.status(400).json({ success: false, message: '请填写所有必填字段' });
    }
    
    const leads = readLeads();
    const index = leads.findIndex(l => l.id === req.params.id);
    
    if (index === -1) {
      console.log('线索不存在');
      return res.status(404).json({ success: false, message: '线索不存在' });
    }
    
    leads[index] = {
      ...leads[index],
      customerName,
      source,
      priority,
      status,
      progress: progress || '',
      responsible,
      nextFollowUp: nextFollowUp || null,
      updatedAt: new Date().toISOString()
    };
    
    console.log('更新后的线索:', leads[index]);
    
    if (!writeLeads(leads)) {
      console.log('写入文件失败');
      return res.status(500).json({ success: false, message: '保存线索失败' });
    }
    
    console.log('线索更新成功');
    res.json({ success: true, data: leads[index], message: '线索更新成功' });
  } catch (error) {
    console.error('更新线索错误:', error);
    res.status(500).json({ success: false, message: '更新线索失败: ' + error.message });
  }
});

app.delete('/api/leads/:id', (req, res) => {
  try {
    const leads = readLeads();
    const index = leads.findIndex(l => l.id === req.params.id);
    
    if (index === -1) {
      return res.status(404).json({ success: false, message: '线索不存在' });
    }
    
    leads.splice(index, 1);
    
    if (!writeLeads(leads)) {
      return res.status(500).json({ success: false, message: '删除线索失败' });
    }
    
    res.json({ success: true, message: '线索删除成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '删除线索失败' });
  }
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
