const API_BASE = '/api/leads';

class LeadApp {
  constructor() {
    this.leads = [];
    this.stats = {};
    this.filters = {
      responsible: '',
      status: '',
      priority: ''
    };
    this.currentEditId = null;
    this.init();
  }

  init() {
    this.bindEvents();
    this.loadData();
  }

  bindEvents() {
    document.getElementById('addLeadBtn').addEventListener('click', () => this.openModal());
    document.getElementById('modalClose').addEventListener('click', () => this.closeModal());
    document.getElementById('cancelBtn').addEventListener('click', () => this.closeModal());
    document.getElementById('saveBtn').addEventListener('click', () => this.saveLead());
    
    document.getElementById('filterResponsible').addEventListener('change', (e) => {
      this.filters.responsible = e.target.value;
      this.loadLeads();
    });
    
    document.getElementById('filterStatus').addEventListener('change', (e) => {
      this.filters.status = e.target.value;
      this.loadLeads();
    });
    
    document.getElementById('filterPriority').addEventListener('change', (e) => {
      this.filters.priority = e.target.value;
      this.loadLeads();
    });
    
    document.getElementById('resetFilters').addEventListener('click', () => {
      this.resetFilters();
    });

    document.getElementById('modalOverlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.closeModal();
      }
    });
  }

  async loadData() {
    await Promise.all([
      this.loadStats(),
      this.loadFilters(),
      this.loadLeads()
    ]);
  }

  async loadStats() {
    try {
      const response = await fetch(`${API_BASE}/stats`);
      const result = await response.json();
      
      if (result.success) {
        this.stats = result.data;
        this.renderStats();
      }
    } catch (error) {
      console.error('加载统计数据失败:', error);
    }
  }

  async loadFilters() {
    try {
      const response = await fetch(`${API_BASE}/filters`);
      const result = await response.json();
      
      if (result.success) {
        this.renderResponsibleFilters(result.data.responsible);
      }
    } catch (error) {
      console.error('加载筛选选项失败:', error);
    }
  }

  async loadLeads() {
    try {
      const queryParams = new URLSearchParams();
      
      if (this.filters.responsible) {
        queryParams.append('responsible', this.filters.responsible);
      }
      if (this.filters.status) {
        queryParams.append('status', this.filters.status);
      }
      if (this.filters.priority) {
        queryParams.append('priority', this.filters.priority);
      }
      
      const url = queryParams.toString() 
        ? `${API_BASE}?${queryParams.toString()}` 
        : API_BASE;
      
      const response = await fetch(url);
      const result = await response.json();
      
      if (result.success) {
        this.leads = result.data;
        this.renderLeads();
      }
    } catch (error) {
      console.error('加载线索列表失败:', error);
      this.showToast('加载线索列表失败', 'error');
    }
  }

  renderStats() {
    document.getElementById('totalLeads').textContent = this.stats.total || 0;
    document.getElementById('pendingLeads').textContent = this.stats.byStatus['待跟进'] || 0;
    document.getElementById('followingLeads').textContent = this.stats.byStatus['跟进中'] || 0;
    document.getElementById('convertedLeads').textContent = this.stats.byStatus['已转化'] || 0;
  }

  renderResponsibleFilters(responsibleList) {
    const select = document.getElementById('filterResponsible');
    const currentValue = select.value;
    
    select.innerHTML = '<option value="">全部</option>';
    
    responsibleList.forEach(responsible => {
      const option = document.createElement('option');
      option.value = responsible;
      option.textContent = responsible;
      if (responsible === currentValue) {
        option.selected = true;
      }
      select.appendChild(option);
    });
  }

  renderLeads() {
    const emptyState = document.getElementById('emptyState');
    const leadsTable = document.getElementById('leadsTable');
    const leadsTableBody = document.getElementById('leadsTableBody');
    const listCount = document.getElementById('listCount');
    
    listCount.textContent = `共 ${this.leads.length} 条线索`;
    
    if (this.leads.length === 0) {
      emptyState.style.display = 'block';
      leadsTable.style.display = 'none';
      return;
    }
    
    emptyState.style.display = 'none';
    leadsTable.style.display = 'table';
    
    leadsTableBody.innerHTML = '';
    
    this.leads.forEach(lead => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td><strong>${this.escapeHtml(lead.customerName)}</strong></td>
        <td>${this.escapeHtml(lead.source)}</td>
        <td class="priority-${this.getPriorityClass(lead.priority)}">${this.escapeHtml(lead.priority)}</td>
        <td title="${this.escapeHtml(lead.progress || '')}">${this.escapeHtml(this.truncateText(lead.progress, 20))}</td>
        <td>${this.formatDate(lead.updatedAt)}</td>
        <td>${this.escapeHtml(lead.responsible)}</td>
        <td class="status-${this.getStatusClass(lead.status)}">${this.escapeHtml(lead.status)}</td>
        <td>
          <div class="action-buttons">
            <button class="btn btn-sm btn-secondary" data-action="edit" data-id="${lead.id}">编辑</button>
            <button class="btn btn-sm btn-danger" data-action="delete" data-id="${lead.id}">删除</button>
          </div>
        </td>
      `;
      
      row.querySelector('[data-action="edit"]').addEventListener('click', () => {
        this.editLead(lead.id);
      });
      
      row.querySelector('[data-action="delete"]').addEventListener('click', () => {
        this.deleteLead(lead.id);
      });
      
      leadsTableBody.appendChild(row);
    });
  }

  openModal(lead = null) {
    const modal = document.getElementById('modalOverlay');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('leadForm');
    
    this.clearFormErrors();
    form.reset();
    
    if (lead) {
      modalTitle.textContent = '编辑线索';
      this.currentEditId = lead.id;
      
      document.getElementById('customerName').value = lead.customerName;
      document.getElementById('source').value = lead.source;
      document.getElementById('priority').value = lead.priority;
      document.getElementById('status').value = lead.status;
      document.getElementById('progress').value = lead.progress || '';
      document.getElementById('responsible').value = lead.responsible;
      document.getElementById('nextFollowUp').value = lead.nextFollowUp || '';
    } else {
      modalTitle.textContent = '新建线索';
      this.currentEditId = null;
    }
    
    modal.style.display = 'flex';
  }

  closeModal() {
    document.getElementById('modalOverlay').style.display = 'none';
    this.clearFormErrors();
  }

  clearFormErrors() {
    const errorElements = document.querySelectorAll('.form-error');
    errorElements.forEach(el => el.textContent = '');
    
    const inputElements = document.querySelectorAll('#leadForm input, #leadForm select, #leadForm textarea');
    inputElements.forEach(el => el.classList.remove('error'));
  }

  showFieldError(fieldId, message) {
    const errorElement = document.getElementById(`${fieldId}Error`);
    const inputElement = document.getElementById(fieldId);
    
    if (errorElement) {
      errorElement.textContent = message;
    }
    if (inputElement) {
      inputElement.classList.add('error');
    }
  }

  validateForm() {
    this.clearFormErrors();
    let isValid = true;
    
    const customerName = document.getElementById('customerName').value.trim();
    const source = document.getElementById('source').value;
    const priority = document.getElementById('priority').value;
    const status = document.getElementById('status').value;
    const responsible = document.getElementById('responsible').value.trim();
    
    if (!customerName) {
      this.showFieldError('customerName', '请输入客户名称');
      isValid = false;
    }
    
    if (!source) {
      this.showFieldError('source', '请选择来源');
      isValid = false;
    }
    
    if (!priority) {
      this.showFieldError('priority', '请选择优先级');
      isValid = false;
    }
    
    if (!status) {
      this.showFieldError('status', '请选择跟进状态');
      isValid = false;
    }
    
    if (!responsible) {
      this.showFieldError('responsible', '请输入负责人姓名');
      isValid = false;
    }
    
    return isValid;
  }

  async saveLead() {
    if (!this.validateForm()) {
      return;
    }
    
    const leadData = {
      customerName: document.getElementById('customerName').value.trim(),
      source: document.getElementById('source').value,
      priority: document.getElementById('priority').value,
      status: document.getElementById('status').value,
      progress: document.getElementById('progress').value.trim(),
      responsible: document.getElementById('responsible').value.trim(),
      nextFollowUp: document.getElementById('nextFollowUp').value || null
    };
    
    console.log('准备保存的数据:', leadData);
    console.log('当前编辑ID:', this.currentEditId);
    
    try {
      let response;
      const url = this.currentEditId ? `${API_BASE}/${this.currentEditId}` : API_BASE;
      const method = this.currentEditId ? 'PUT' : 'POST';
      
      console.log(`发送 ${method} 请求到: ${url}`);
      
      response = await fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(leadData)
      });
      
      console.log('响应状态:', response.status);
      console.log('响应状态文本:', response.statusText);
      
      const text = await response.text();
      console.log('响应原始文本:', text);
      
      let result;
      try {
        result = JSON.parse(text);
      } catch (parseError) {
        console.error('解析响应JSON失败:', parseError);
        this.showToast('服务器响应格式错误', 'error');
        return;
      }
      
      console.log('解析后的结果:', result);
      
      if (result.success) {
        this.closeModal();
        this.showToast(this.currentEditId ? '线索更新成功' : '线索创建成功', 'success');
        await this.loadData();
      } else {
        this.showToast(result.message || '保存失败', 'error');
      }
    } catch (error) {
      console.error('保存线索失败:', error);
      this.showToast('保存失败: ' + error.message, 'error');
    }
  }

  async editLead(id) {
    try {
      const response = await fetch(`${API_BASE}/${id}`);
      const result = await response.json();
      
      if (result.success) {
        this.openModal(result.data);
      } else {
        this.showToast('获取线索详情失败', 'error');
      }
    } catch (error) {
      console.error('获取线索详情失败:', error);
      this.showToast('获取线索详情失败', 'error');
    }
  }

  async deleteLead(id) {
    if (!confirm('确定要删除这条线索吗？此操作不可恢复。')) {
      return;
    }
    
    try {
      const response = await fetch(`${API_BASE}/${id}`, {
        method: 'DELETE'
      });
      
      const result = await response.json();
      
      if (result.success) {
        this.showToast('线索删除成功', 'success');
        await this.loadData();
      } else {
        this.showToast(result.message || '删除失败', 'error');
      }
    } catch (error) {
      console.error('删除线索失败:', error);
      this.showToast('删除失败，请稍后重试', 'error');
    }
  }

  resetFilters() {
    this.filters = {
      responsible: '',
      status: '',
      priority: ''
    };
    
    document.getElementById('filterResponsible').value = '';
    document.getElementById('filterStatus').value = '';
    document.getElementById('filterPriority').value = '';
    
    this.loadLeads();
  }

  showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const icon = type === 'success' ? '✓' : '✕';
    
    toast.innerHTML = `
      <span class="toast-icon">${icon}</span>
      <span class="toast-message">${this.escapeHtml(message)}</span>
    `;
    
    container.appendChild(toast);
    
    setTimeout(() => {
      toast.style.animation = 'slideIn 0.3s ease reverse';
      setTimeout(() => {
        container.removeChild(toast);
      }, 300);
    }, 3000);
  }

  getPriorityClass(priority) {
    switch (priority) {
      case '高': return 'high';
      case '中': return 'medium';
      case '低': return 'low';
      default: return 'medium';
    }
  }

  getStatusClass(status) {
    switch (status) {
      case '待跟进': return 'pending';
      case '跟进中': return 'following';
      case '已转化': return 'converted';
      case '已流失': return 'lost';
      default: return 'pending';
    }
  }

  formatDate(dateString) {
    if (!dateString) return '-';
    
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  }

  truncateText(text, maxLength) {
    if (!text) return '-';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  }

  escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new LeadApp();
});
