import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  signInWithCustomToken
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  onSnapshot, 
  where, 
  orderBy, 
  writeBatch
} from 'firebase/firestore';
import { 
  LayoutDashboard, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  Settings, 
  PieChart as IconPieChart, // Renomeado para evitar conflito com Recharts
  TrendingUp, 
  Calendar, 
  Plus, 
  Trash2, 
  Edit2, 
  Filter, 
  CheckCircle, 
  XCircle,
  Menu,
  FileText,
  Wallet,
  Search,
  X
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  LineChart, 
  Line,
  AreaChart,
  Area
} from 'recharts';

// --- CONFIGURAÇÃO DO FIREBASE ---
// Em produção, substitua estas strings vazias pelas suas credenciais do Firebase Console
const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');

// Inicialização segura
// Substitua isso no seu código local
const firebaseConfig = {
  const firebaseConfig = {
  apiKey: "AIzaSyD9zBaCoUREB-VpRodMzlYtdSMu0mf4yPk",
  authDomain: "financeiro-19f3e.firebaseapp.com",
  projectId: "financeiro-19f3e",
  storageBucket: "financeiro-19f3e.firebasestorage.app",
  messagingSenderId: "596230582610",
  appId: "1:596230582610:web:7d1dcc6ee6e9227bce8a8b",
};
// --- UTILITÁRIOS ---
const formatCurrency = (value) => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
};

const getMonthName = (monthIndex) => {
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return months[monthIndex];
};

// --- COMPONENTES UI ---
const Card = ({ title, value, subtext, type = 'neutral', icon: Icon }) => {
  const colors = {
    neutral: 'bg-white border-l-4 border-gray-500',
    success: 'bg-white border-l-4 border-green-500',
    danger: 'bg-white border-l-4 border-red-500',
    warning: 'bg-white border-l-4 border-yellow-500',
    info: 'bg-white border-l-4 border-blue-500',
  };
  
  const textColors = {
    neutral: 'text-gray-600',
    success: 'text-green-600',
    danger: 'text-red-600',
    warning: 'text-yellow-600',
    info: 'text-blue-600',
  };

  return (
    <div className={`p-4 rounded shadow-sm ${colors[type]} flex items-center justify-between`}>
      <div>
        <h3 className="text-gray-500 text-xs font-bold uppercase tracking-wider">{title}</h3>
        <p className={`text-xl font-bold mt-1 ${textColors[type]}`}>{value}</p>
        {subtext && <p className="text-xs text-gray-400 mt-1">{subtext}</p>}
      </div>
      {Icon && <Icon className={`w-8 h-8 opacity-20 ${textColors[type]}`} />}
    </div>
  );
};

const Button = ({ children, onClick, variant = 'primary', className = '', type = 'button' }) => {
  const variants = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white',
    secondary: 'bg-gray-200 hover:bg-gray-300 text-gray-800',
    danger: 'bg-red-500 hover:bg-red-600 text-white',
    success: 'bg-green-600 hover:bg-green-700 text-white',
    ghost: 'bg-transparent hover:bg-gray-100 text-gray-600'
  };
  return (
    <button 
      type={type}
      onClick={onClick} 
      className={`px-4 py-2 rounded text-sm font-medium transition-colors ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
};

const Modal = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-xl font-bold text-gray-800">{title}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <XCircle size={24} />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
};

// --- COMPONENTES PRINCIPAIS DA APLICAÇÃO ---

// 1. DASHBOARD AVANÇADO
const Dashboard = ({ transactions, accounts, settings }) => {
  // Filtros
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10), // Início do ano atual
    end: new Date(new Date().getFullYear(), 11, 31).toISOString().slice(0, 10) // Fim do ano atual
  });
  const [filters, setFilters] = useState({
    categoryId: '',
    entityId: '',
    accountId: ''
  });
  const [showFilters, setShowFilters] = useState(false);

  // Filtragem dos dados
  const filteredData = useMemo(() => {
    return transactions.filter(t => {
      const tDate = t.date;
      const inDateRange = tDate >= dateRange.start && tDate <= dateRange.end;
      const matchCategory = filters.categoryId ? t.categoryId === filters.categoryId : true;
      const matchEntity = filters.entityId ? t.entityId === filters.entityId : true;
      const matchAccount = filters.accountId ? t.accountId === filters.accountId : true;

      return inDateRange && matchCategory && matchEntity && matchAccount;
    });
  }, [transactions, dateRange, filters]);

  // Cálculos de KPIs
  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let pendingIncome = 0;
    let pendingExpense = 0;
    let countPaid = 0;
    let countPending = 0;

    filteredData.forEach(t => {
      if (t.type === 'receita') {
        if (t.status === 'pago') {
            income += Number(t.amount);
            countPaid++;
        } else {
            pendingIncome += Number(t.amount);
            countPending++;
        }
      } else {
        if (t.status === 'pago') {
            expense += Number(t.amount);
            countPaid++;
        } else {
            pendingExpense += Number(t.amount);
            countPending++;
        }
      }
    });

    // Saldo atual real (considera todas as contas até hoje, não só o filtro, para mostrar a realidade bancária)
    // Mas para o contexto de "Resultado do Período", usamos os dados filtrados.
    const periodBalance = income - expense;

    return { income, expense, pendingIncome, pendingExpense, periodBalance, countPaid, countPending };
  }, [filteredData]);

  // Dados para o Gráfico de Evolução (Agrupado por Mês)
  const evolutionChartData = useMemo(() => {
    const grouped = {};
    
    // Inicializa meses no intervalo para garantir continuidade no gráfico
    const start = new Date(dateRange.start);
    const end = new Date(dateRange.end);
    let current = new Date(start.getFullYear(), start.getMonth(), 1);

    while (current <= end) {
        const key = `${current.getFullYear()}-${String(current.getMonth()+1).padStart(2,'0')}`;
        grouped[key] = { name: `${getMonthName(current.getMonth())}/${current.getFullYear().toString().substr(2)}`, Receita: 0, Despesa: 0, Projetado: 0 };
        current.setMonth(current.getMonth() + 1);
    }

    filteredData.forEach(t => {
      const key = t.date.slice(0, 7); // YYYY-MM
      if (grouped[key]) {
        if (t.type === 'receita') {
           grouped[key].Receita += Number(t.amount);
        } else {
           grouped[key].Despesa += Number(t.amount);
        }
      }
    });

    return Object.values(grouped);
  }, [filteredData, dateRange]);

  // Dados para Top 5
  const getTop5 = (type) => {
    const grouped = {};
    filteredData.filter(t => t.type === type).forEach(t => {
        // Usa nome da categoria ou "Sem Categoria"
        const catName = settings.categories.find(c => c.id === t.categoryId)?.name || 'Outros';
        if (!grouped[catName]) grouped[catName] = 0;
        grouped[catName] += Number(t.amount);
    });

    return Object.entries(grouped)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  };

  const topIncome = getTop5('receita');
  const topExpense = getTop5('despesa');

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      
      {/* BARRA DE FILTROS */}
      <div className="bg-white p-4 rounded shadow-sm border border-gray-100">
        <div className="flex justify-between items-center cursor-pointer" onClick={() => setShowFilters(!showFilters)}>
           <div className="flex items-center gap-2 text-gray-700 font-bold">
             <Filter size={20} />
             <span>Filtros do Dashboard</span>
           </div>
           <button className="text-blue-600 text-sm hover:underline">{showFilters ? 'Ocultar' : 'Mostrar'}</button>
        </div>

        {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mt-4 animate-slide-down">
                <div>
                    <label className="text-xs text-gray-500 font-bold uppercase">De</label>
                    <input type="date" value={dateRange.start} onChange={e => setDateRange({...dateRange, start: e.target.value})} className="w-full border p-2 rounded text-sm" />
                </div>
                <div>
                    <label className="text-xs text-gray-500 font-bold uppercase">Até</label>
                    <input type="date" value={dateRange.end} onChange={e => setDateRange({...dateRange, end: e.target.value})} className="w-full border p-2 rounded text-sm" />
                </div>
                <div>
                    <label className="text-xs text-gray-500 font-bold uppercase">Categoria</label>
                    <select value={filters.categoryId} onChange={e => setFilters({...filters, categoryId: e.target.value})} className="w-full border p-2 rounded text-sm">
                        <option value="">Todas</option>
                        {settings.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-xs text-gray-500 font-bold uppercase">Cliente/Fornecedor</label>
                    <select value={filters.entityId} onChange={e => setFilters({...filters, entityId: e.target.value})} className="w-full border p-2 rounded text-sm">
                        <option value="">Todos</option>
                        {settings.entities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
                <div className="flex items-end">
                    <button onClick={() => {
                        setFilters({ categoryId: '', entityId: '', accountId: '' });
                        setDateRange({ start: new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10), end: new Date(new Date().getFullYear(), 11, 31).toISOString().slice(0, 10) });
                    }} className="text-sm text-red-500 hover:text-red-700 w-full text-center pb-2">Limpar Filtros</button>
                </div>
            </div>
        )}
      </div>

      {/* CARDS DE KPI */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* Linha 1: Financeiro */}
        <div className="lg:col-span-2"><Card title="Entradas (Período)" value={formatCurrency(stats.income)} subtext={`A receber: ${formatCurrency(stats.pendingIncome)}`} type="success" icon={ArrowUpCircle} /></div>
        <div className="lg:col-span-2"><Card title="Saídas (Período)" value={formatCurrency(stats.expense)} subtext={`A pagar: ${formatCurrency(stats.pendingExpense)}`} type="danger" icon={ArrowDownCircle} /></div>
        <div className="lg:col-span-2"><Card title="Saldo do Período" value={formatCurrency(stats.periodBalance)} subtext="Receitas Pagas - Despesas Pagas" type={stats.periodBalance >= 0 ? 'info' : 'warning'} icon={Wallet} /></div>
        
        {/* Linha 2: Operacional */}
        <div className="lg:col-span-2"><Card title="Contas Pagas" value={stats.countPaid} subtext="Quantidade" type="neutral" icon={CheckCircle} /></div>
        <div className="lg:col-span-2"><Card title="Contas Pendentes" value={stats.countPending} subtext="Quantidade" type="warning" icon={Calendar} /></div>
        <div className="lg:col-span-2"><Card title="Fluxo Futuro Estimado" value={formatCurrency(stats.pendingIncome - stats.pendingExpense)} subtext="A Receber - A Pagar" type="neutral" icon={TrendingUp} /></div>
      </div>

      {/* GRÁFICO DE EVOLUÇÃO */}
      <div className="bg-white p-4 rounded shadow-sm h-96">
        <h3 className="text-lg font-bold mb-4 text-gray-700">Evolução Financeira (Período Selecionado)</h3>
        <p className="text-xs text-gray-400 mb-2">Inclui dados históricos e futuros baseados nas contas cadastradas.</p>
        <ResponsiveContainer width="100%" height="90%">
          <AreaChart data={evolutionChartData}>
            <defs>
              <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1}/>
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
            <XAxis dataKey="name" axisLine={false} tickLine={false} />
            <YAxis axisLine={false} tickLine={false} tickFormatter={(val) => `R$${val/1000}k`} />
            <Tooltip formatter={(value) => formatCurrency(value)} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'}} />
            <Legend verticalAlign="top" height={36}/>
            <Area type="monotone" dataKey="Receita" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorIncome)" />
            <Area type="monotone" dataKey="Despesa" stroke="#ef4444" strokeWidth={3} fillOpacity={1} fill="url(#colorExpense)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* GRÁFICOS TOP 5 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded shadow-sm">
              <h3 className="text-md font-bold text-gray-700 mb-4 border-l-4 border-green-500 pl-2">Top 5 Receitas por Categoria</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={topIncome} margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 12}} />
                        <Tooltip formatter={(value) => formatCurrency(value)} cursor={{fill: 'transparent'}} />
                        <Bar dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]} barSize={20} />
                    </BarChart>
                </ResponsiveContainer>
              </div>
          </div>

          <div className="bg-white p-6 rounded shadow-sm">
              <h3 className="text-md font-bold text-gray-700 mb-4 border-l-4 border-red-500 pl-2">Top 5 Despesas por Categoria</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={topExpense} margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 12}} />
                        <Tooltip formatter={(value) => formatCurrency(value)} cursor={{fill: 'transparent'}} />
                        <Bar dataKey="value" fill="#ef4444" radius={[0, 4, 4, 0]} barSize={20} />
                    </BarChart>
                </ResponsiveContainer>
              </div>
          </div>
      </div>
    </div>
  );
};

// 2. TRANSAÇÕES (Pagamentos/Recebimentos)
const TransactionList = ({ type, transactions, settings, onAdd, onEdit, onDelete, onStatusChange }) => {
  const [filterMonth, setFilterMonth] = useState(new Date().toISOString().slice(0, 7));
  const [filterStatus, setFilterStatus] = useState('all');

  const filtered = transactions.filter(t => {
    const matchesType = type === 'all' ? true : t.type === type;
    const matchesMonth = t.date.startsWith(filterMonth);
    const matchesStatus = filterStatus === 'all' ? true : t.status === filterStatus;
    return matchesType && matchesMonth && matchesStatus;
  }).sort((a, b) => new Date(a.date) - new Date(b.date));

  const total = filtered.reduce((acc, t) => acc + Number(t.amount), 0);

  return (
    <div className="bg-white rounded shadow-sm p-4">
      <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
        <h2 className="text-xl font-bold text-gray-800">
          {type === 'receita' ? 'Contas a Receber' : type === 'despesa' ? 'Contas a Pagar' : 'Extrato Completo'}
        </h2>
        <div className="flex flex-wrap gap-2">
          <input 
            type="month" 
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="border rounded p-2 text-sm"
          />
          <select 
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="border rounded p-2 text-sm"
          >
            <option value="all">Todos Status</option>
            <option value="pendente">Pendente</option>
            <option value="pago">Pago</option>
          </select>
          <Button onClick={() => onAdd(type === 'all' ? 'despesa' : type)} variant="primary">
            <Plus size={16} className="inline mr-1" /> Nova
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-gray-600 uppercase">
            <tr>
              <th className="p-3">Data</th>
              <th className="p-3">Descrição</th>
              <th className="p-3">Categoria</th>
              <th className="p-3">Entidade</th>
              <th className="p-3 text-right">Valor</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3 text-center">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map(t => (
              <tr key={t.id} className="hover:bg-gray-50">
                <td className="p-3">{formatDate(t.date)}</td>
                <td className="p-3">
                  <div className="font-medium text-gray-800">{t.description}</div>
                  {t.installmentInfo && <span className="text-xs text-blue-500 bg-blue-50 px-1 rounded">{t.installmentInfo}</span>}
                </td>
                <td className="p-3">{settings.categories.find(c => c.id === t.categoryId)?.name || '-'}</td>
                <td className="p-3">{settings.entities.find(e => e.id === t.entityId)?.name || '-'}</td>
                <td className={`p-3 text-right font-bold ${t.type === 'receita' ? 'text-green-600' : 'text-red-600'}`}>
                  {formatCurrency(t.amount)}
                </td>
                <td className="p-3 text-center">
                  <button 
                    onClick={() => onStatusChange(t)}
                    className={`px-2 py-1 rounded-full text-xs font-bold ${t.status === 'pago' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}
                  >
                    {t.status === 'pago' ? 'PAGO' : 'PENDENTE'}
                  </button>
                </td>
                <td className="p-3 text-center flex justify-center gap-2">
                  <button onClick={() => onEdit(t)} className="text-blue-500 hover:text-blue-700"><Edit2 size={16}/></button>
                  <button onClick={() => onDelete(t.id)} className="text-red-500 hover:text-red-700"><Trash2 size={16}/></button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan="7" className="p-8 text-center text-gray-400">Nenhum lançamento encontrado.</td>
              </tr>
            )}
          </tbody>
          <tfoot className="bg-gray-50 font-bold text-gray-700">
            <tr>
              <td colSpan="4" className="p-3 text-right">Total:</td>
              <td className="p-3 text-right">{formatCurrency(total)}</td>
              <td colSpan="2"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

// 3. FLUXO DE CAIXA
const CashFlow = ({ transactions, accounts }) => {
  const [viewMode, setViewMode] = useState('daily'); // daily, monthly
  
  const cashFlowData = useMemo(() => {
    // 1. Calculate Initial Balance (Total of all accounts initial balances)
    const initialBalance = accounts.reduce((acc, curr) => acc + Number(curr.initialBalance || 0), 0);
    
    // 2. Sort all transactions
    const sorted = [...transactions].sort((a, b) => new Date(a.date) - new Date(b.date));

    // 3. Group
    const groups = {};
    
    // Initialize map
    sorted.forEach(t => {
      const key = viewMode === 'daily' ? t.date : t.date.slice(0, 7);
      if (!groups[key]) groups[key] = { income: 0, expense: 0, balance: 0 };
    });

    // Populate
    sorted.forEach(t => {
      if (t.status !== 'pago') return; // Cash flow considers realized cash
      const key = viewMode === 'daily' ? t.date : t.date.slice(0, 7);
      if (t.type === 'receita') groups[key].income += Number(t.amount);
      else groups[key].expense += Number(t.amount);
    });

    // Calculate running balance
    let runningBalance = initialBalance;
    const result = Object.keys(groups).sort().map(date => {
      const g = groups[date];
      g.prevBalance = runningBalance;
      g.result = g.income - g.expense;
      runningBalance += g.result;
      g.finalBalance = runningBalance;
      return { date, ...g };
    });

    return result;
  }, [transactions, accounts, viewMode]);

  return (
    <div className="bg-white rounded shadow-sm p-4">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-gray-800">Fluxo de Caixa Realizado</h2>
        <div className="flex gap-2">
          <Button variant={viewMode === 'daily' ? 'primary' : 'secondary'} onClick={() => setViewMode('daily')}>Diário</Button>
          <Button variant={viewMode === 'monthly' ? 'primary' : 'secondary'} onClick={() => setViewMode('monthly')}>Mensal</Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-gray-100 text-gray-600">
              <th className="p-3 border">Período</th>
              <th className="p-3 border text-right">Saldo Inicial</th>
              <th className="p-3 border text-right text-green-600">Entradas</th>
              <th className="p-3 border text-right text-red-600">Saídas</th>
              <th className="p-3 border text-right">Resultado</th>
              <th className="p-3 border text-right font-bold bg-gray-50">Saldo Final</th>
            </tr>
          </thead>
          <tbody>
            {cashFlowData.map((row, idx) => (
              <tr key={idx} className="hover:bg-gray-50">
                <td className="p-3 border">{viewMode === 'daily' ? formatDate(row.date) : row.date}</td>
                <td className="p-3 border text-right text-gray-500">{formatCurrency(row.prevBalance)}</td>
                <td className="p-3 border text-right text-green-600">{formatCurrency(row.income)}</td>
                <td className="p-3 border text-right text-red-600">{formatCurrency(row.expense)}</td>
                <td className={`p-3 border text-right font-medium ${row.result >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>
                  {formatCurrency(row.result)}
                </td>
                <td className={`p-3 border text-right font-bold ${row.finalBalance >= 0 ? 'text-black' : 'text-red-600'}`}>
                  {formatCurrency(row.finalBalance)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 4. RELATÓRIOS (DRE e Orçamento)
const Reports = ({ transactions, settings, budgets }) => {
  const [activeTab, setActiveTab] = useState('dre');
  const [year, setYear] = useState(new Date().getFullYear());

  // Logic for DRE
  const dreData = useMemo(() => {
    // Structure: Revenue, Direct Costs (CMV/CSP), Gross Margin, Op Expenses, Net Result
    const data = { revenue: 0, costs: 0, expenses: 0 };
    
    transactions.forEach(t => {
      const tYear = new Date(t.date).getFullYear();
      if (tYear !== year || t.status !== 'pago') return;

      const cat = settings.categories.find(c => c.id === t.categoryId);
      const catType = cat?.type || 'despesa'; // custo or despesa

      if (t.type === 'receita') {
        data.revenue += Number(t.amount);
      } else {
        if (catType === 'custo') data.costs += Number(t.amount);
        else data.expenses += Number(t.amount);
      }
    });
    return data;
  }, [transactions, settings, year]);

  // Logic for Budget
  const budgetData = useMemo(() => {
    // Group realized expenses by category for current year
    const realized = {};
    transactions.forEach(t => {
       const tDate = new Date(t.date);
       if(tDate.getFullYear() !== year || t.type !== 'despesa') return;
       if (!realized[t.categoryId]) realized[t.categoryId] = 0;
       realized[t.categoryId] += Number(t.amount);
    });

    // Map budgets to table rows
    return budgets.map(b => {
      const catName = settings.categories.find(c => c.id === b.categoryId)?.name || 'Desconhecida';
      const real = realized[b.categoryId] || 0;
      const planned = Number(b.amount) * 12; // Assuming monthly budget entry means annual projection or we could filter by month
      return { category: catName, planned, real, diff: planned - real };
    });

  }, [transactions, budgets, settings, year]);

  return (
    <div className="space-y-6">
      <div className="flex gap-4 border-b">
        <button className={`p-3 ${activeTab==='dre' ? 'border-b-2 border-blue-500 font-bold' : ''}`} onClick={()=>setActiveTab('dre')}>DRE Gerencial</button>
        <button className={`p-3 ${activeTab==='budget' ? 'border-b-2 border-blue-500 font-bold' : ''}`} onClick={()=>setActiveTab('budget')}>Orçado vs Realizado</button>
      </div>

      <div className="flex justify-end">
         <select value={year} onChange={e => setYear(Number(e.target.value))} className="border p-2 rounded">
           {[2023, 2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
         </select>
      </div>

      {activeTab === 'dre' && (
        <div className="bg-white p-6 rounded shadow max-w-2xl mx-auto">
          <h3 className="text-center font-bold text-xl mb-6">Demonstrativo de Resultado - {year}</h3>
          <div className="space-y-2">
            <div className="flex justify-between p-2 bg-green-50"><span>(+) Receita Bruta</span> <span className="font-bold">{formatCurrency(dreData.revenue)}</span></div>
            <div className="flex justify-between p-2 bg-red-50 text-red-700"><span>(-) Custos Variáveis</span> <span>{formatCurrency(dreData.costs)}</span></div>
            <div className="flex justify-between p-2 border-t-2 border-gray-300 font-bold"><span>(=) Margem de Contribuição</span> <span>{formatCurrency(dreData.revenue - dreData.costs)}</span></div>
            <div className="flex justify-between p-2 bg-red-50 text-red-700"><span>(-) Despesas Operacionais</span> <span>{formatCurrency(dreData.expenses)}</span></div>
            <div className={`flex justify-between p-4 mt-4 text-white font-bold rounded ${dreData.revenue - dreData.costs - dreData.expenses >= 0 ? 'bg-blue-600' : 'bg-red-600'}`}>
              <span>(=) Resultado Líquido</span>
              <span>{formatCurrency(dreData.revenue - dreData.costs - dreData.expenses)}</span>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'budget' && (
         <div className="bg-white p-4 rounded shadow">
           <table className="w-full text-sm text-left">
             <thead className="bg-gray-100">
               <tr>
                 <th className="p-3">Categoria</th>
                 <th className="p-3 text-right">Orçado (Anual)</th>
                 <th className="p-3 text-right">Realizado</th>
                 <th className="p-3 text-right">Diferença</th>
                 <th className="p-3 text-center">%</th>
               </tr>
             </thead>
             <tbody>
               {budgetData.map((b, i) => (
                 <tr key={i} className="border-b">
                   <td className="p-3">{b.category}</td>
                   <td className="p-3 text-right">{formatCurrency(b.planned)}</td>
                   <td className="p-3 text-right">{formatCurrency(b.real)}</td>
                   <td className={`p-3 text-right ${b.diff < 0 ? 'text-red-500' : 'text-green-500'}`}>{formatCurrency(b.diff)}</td>
                   <td className="p-3 text-center">{b.planned > 0 ? ((b.real / b.planned) * 100).toFixed(1) + '%' : '-'}</td>
                 </tr>
               ))}
               {budgetData.length === 0 && <tr><td colSpan="5" className="p-4 text-center text-gray-500">Cadastre orçamentos nas configurações.</td></tr>}
             </tbody>
           </table>
         </div>
      )}
    </div>
  );
};

// 5. CONFIGURAÇÕES
const SettingsPanel = ({ settings, onUpdateSettings, budgets, onUpdateBudget }) => {
  const [activeTab, setActiveTab] = useState('categories');
  const [newItem, setNewItem] = useState('');
  const [extraField, setExtraField] = useState(''); // Used for 'type' in categories or 'initialBalance' in accounts

  const handleAdd = async () => {
    if (!newItem) return;
    
    // Logic for Settings CRUD
    // Note: In a real app we'd have delete/edit here too. Keeping it simple for add.
    const collectionName = activeTab === 'budgets' ? 'budgets' : 'settings';
    // Implementation passed via props wrapper in App
    let payload = {};

    if (activeTab === 'categories') payload = { name: newItem, type: extraField || 'despesa', group: 'general' }; // type: custo/despesa
    if (activeTab === 'accounts') payload = { name: newItem, initialBalance: Number(extraField) || 0, type: 'account' };
    if (activeTab === 'entities') payload = { name: newItem, type: extraField || 'cliente', group: 'entities' };
    
    await onUpdateSettings(activeTab, payload);
    setNewItem(''); setExtraField('');
  };

  return (
    <div className="bg-white rounded shadow min-h-[500px]">
      <div className="flex flex-wrap border-b">
        <button onClick={() => setActiveTab('categories')} className={`p-4 ${activeTab === 'categories' ? 'border-b-2 border-blue-600 font-bold' : ''}`}>Categorias</button>
        <button onClick={() => setActiveTab('accounts')} className={`p-4 ${activeTab === 'accounts' ? 'border-b-2 border-blue-600 font-bold' : ''}`}>Contas/Bancos</button>
        <button onClick={() => setActiveTab('entities')} className={`p-4 ${activeTab === 'entities' ? 'border-b-2 border-blue-600 font-bold' : ''}`}>Clientes/Fornecedores</button>
        <button onClick={() => setActiveTab('budgets')} className={`p-4 ${activeTab === 'budgets' ? 'border-b-2 border-blue-600 font-bold' : ''}`}>Orçamento</button>
      </div>

      <div className="p-6">
        <div className="flex gap-2 mb-6 bg-gray-50 p-4 rounded">
          {activeTab === 'budgets' ? (
             <>
                <select className="border p-2 rounded" value={newItem} onChange={e=>setNewItem(e.target.value)}>
                  <option value="">Selecione Categoria</option>
                  {settings.categories.filter(c=>c.type!=='receita').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input type="number" placeholder="Valor Mensal" className="border p-2 rounded w-40" value={extraField} onChange={e=>setExtraField(e.target.value)} />
                <Button onClick={async () => {
                   if(newItem && extraField) onUpdateBudget({ categoryId: newItem, amount: Number(extraField) });
                   setNewItem(''); setExtraField('');
                }}>Definir Meta</Button>
             </>
          ) : (
            <>
              <input 
                type="text" 
                placeholder={`Nova ${activeTab === 'categories' ? 'Categoria' : activeTab === 'accounts' ? 'Conta' : 'Entidade'}`} 
                className="border p-2 rounded flex-1"
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
              />
              
              {activeTab === 'categories' && (
                <select className="border p-2 rounded" value={extraField} onChange={e=>setExtraField(e.target.value)}>
                  <option value="despesa">Despesa Operacional</option>
                  <option value="custo">Custo (CMV/Serviço)</option>
                  <option value="receita">Receita</option>
                </select>
              )}
              
              {activeTab === 'accounts' && (
                <input type="number" placeholder="Saldo Inicial" className="border p-2 rounded w-32" value={extraField} onChange={e=>setExtraField(e.target.value)} />
              )}

              {activeTab === 'entities' && (
                 <select className="border p-2 rounded" value={extraField} onChange={e=>setExtraField(e.target.value)}>
                   <option value="cliente">Cliente</option>
                   <option value="fornecedor">Fornecedor</option>
                 </select>
              )}

              <Button onClick={handleAdd}>Adicionar</Button>
            </>
          )}
        </div>

        <div className="space-y-2">
           {activeTab === 'categories' && settings.categories.map(i => (
             <div key={i.id} className="p-2 border rounded flex justify-between">
               <span>{i.name}</span> <span className="text-xs bg-gray-200 px-2 py-1 rounded">{i.type}</span>
             </div>
           ))}
           {activeTab === 'accounts' && settings.accounts.map(i => (
             <div key={i.id} className="p-2 border rounded flex justify-between">
               <span>{i.name}</span> <span className="font-mono">{formatCurrency(i.initialBalance || 0)}</span>
             </div>
           ))}
           {activeTab === 'entities' && settings.entities.map(i => (
             <div key={i.id} className="p-2 border rounded flex justify-between">
               <span>{i.name}</span> <span className="text-xs bg-gray-200 px-2 py-1 rounded uppercase">{i.type}</span>
             </div>
           ))}
           {activeTab === 'budgets' && budgets.map(b => (
             <div key={b.id} className="p-2 border rounded flex justify-between">
               <span>{settings.categories.find(c=>c.id===b.categoryId)?.name}</span> <span>{formatCurrency(b.amount)}/mês</span>
             </div>
           ))}
        </div>
      </div>
    </div>
  );
};

// FORMULÁRIO DE TRANSAÇÃO (MODAL)
const TransactionForm = ({ isOpen, onClose, onSubmit, settings, initialData }) => {
  const [formData, setFormData] = useState({
    type: 'despesa',
    description: '',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    categoryId: '',
    accountId: '',
    entityId: '',
    status: 'pendente',
    installments: 1
  });

  useEffect(() => {
    if (initialData) {
      setFormData({ ...initialData, installments: 1 }); // Editing usually disables installment changing for safety
    } else {
      setFormData({
        type: 'despesa', description: '', amount: '', date: new Date().toISOString().slice(0, 10),
        categoryId: '', accountId: '', entityId: '', status: 'pendente', installments: 1
      });
    }
  }, [initialData, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={initialData ? "Editar Lançamento" : "Novo Lançamento"}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Tipo</label>
            <select 
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              value={formData.type}
              onChange={(e) => setFormData({...formData, type: e.target.value})}
              disabled={!!initialData}
            >
              <option value="despesa">Saída (Despesa)</option>
              <option value="receita">Entrada (Receita)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Valor</label>
            <input 
              type="number" step="0.01" required
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              value={formData.amount}
              onChange={(e) => setFormData({...formData, amount: e.target.value})}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Descrição</label>
          <input 
            type="text" required
            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
            value={formData.description}
            onChange={(e) => setFormData({...formData, description: e.target.value})}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Data de Vencimento/Pagamento</label>
            <input 
              type="date" required
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              value={formData.date}
              onChange={(e) => setFormData({...formData, date: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Status</label>
            <select 
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              value={formData.status}
              onChange={(e) => setFormData({...formData, status: e.target.value})}
            >
              <option value="pendente">Pendente</option>
              <option value="pago">Pago</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Categoria</label>
            <select 
              required
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              value={formData.categoryId}
              onChange={(e) => setFormData({...formData, categoryId: e.target.value})}
            >
              <option value="">Selecione...</option>
              {settings.categories.filter(c => 
                 formData.type === 'receita' ? c.type === 'receita' : c.type !== 'receita'
              ).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
             <label className="block text-sm font-medium text-gray-700">Conta Bancária</label>
             <select 
              required
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              value={formData.accountId}
              onChange={(e) => setFormData({...formData, accountId: e.target.value})}
            >
              <option value="">Selecione...</option>
              {settings.accounts.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>

        <div>
             <label className="block text-sm font-medium text-gray-700">Cliente/Fornecedor</label>
             <select 
              className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              value={formData.entityId}
              onChange={(e) => setFormData({...formData, entityId: e.target.value})}
            >
              <option value="">Opcional</option>
              {settings.entities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
        </div>

        {!initialData && (
          <div>
            <label className="block text-sm font-medium text-gray-700">Repetir/Parcelas (Meses)</label>
            <input 
               type="number" min="1" max="60"
               className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
               value={formData.installments}
               onChange={(e) => setFormData({...formData, installments: e.target.value})}
            />
            <p className="text-xs text-gray-500 mt-1">Gera lançamentos futuros automaticamente.</p>
          </div>
        )}

        <div className="flex justify-end pt-4">
          <Button type="submit" variant="primary">Salvar</Button>
        </div>
      </form>
    </Modal>
  );
};

// --- APP COMPONENT ---
export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('dashboard');
  
  // Data State
  const [transactions, setTransactions] = useState([]);
  const [settings, setSettings] = useState({ categories: [], accounts: [], entities: [] });
  const [budgets, setBudgets] = useState([]);

  // UI State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // AUTH & INIT
  useEffect(() => {
    const initAuth = async () => {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(auth, __initial_auth_token);
      } else {
        await signInAnonymously(auth);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  // DATA FETCHING
  useEffect(() => {
    if (!user) {
        setLoading(false);
        return;
    }

    const userId = user.uid;

    // Collections
    const transRef = collection(db, 'artifacts', appId, 'users', userId, 'transactions');
    const catsRef = collection(db, 'artifacts', appId, 'users', userId, 'categories');
    const accsRef = collection(db, 'artifacts', appId, 'users', userId, 'accounts');
    const entsRef = collection(db, 'artifacts', appId, 'users', userId, 'entities');
    const budRef = collection(db, 'artifacts', appId, 'users', userId, 'budgets');

    const unsubTrans = onSnapshot(transRef, (snap) => {
        setTransactions(snap.docs.map(d => ({id: d.id, ...d.data()})));
        setLoading(false);
    });

    const unsubCats = onSnapshot(catsRef, (snap) => setSettings(p => ({...p, categories: snap.docs.map(d => ({id: d.id, ...d.data()}))})));
    const unsubAccs = onSnapshot(accsRef, (snap) => setSettings(p => ({...p, accounts: snap.docs.map(d => ({id: d.id, ...d.data()}))})));
    const unsubEnts = onSnapshot(entsRef, (snap) => setSettings(p => ({...p, entities: snap.docs.map(d => ({id: d.id, ...d.data()}))})));
    const unsubBuds = onSnapshot(budRef, (snap) => setBudgets(snap.docs.map(d => ({id: d.id, ...d.data()}))));

    // Seed defaults if empty
    // In a real app, this would be a separate onboarding function
    
    return () => {
        unsubTrans(); unsubCats(); unsubAccs(); unsubEnts(); unsubBuds();
    };
  }, [user]);

  // ACTIONS
  const handleSaveTransaction = async (data) => {
    if (!user) return;
    
    const batch = writeBatch(db);
    const transCol = collection(db, 'artifacts', appId, 'users', user.uid, 'transactions');

    if (editingTransaction) {
        // Edit single
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'transactions', editingTransaction.id);
        const { installments, ...cleanData } = data; // Don't save installments count on edit
        await updateDoc(ref, cleanData);
    } else {
        // Add (possibly multiple)
        const installments = parseInt(data.installments) || 1;
        const baseDate = new Date(data.date);
        const amountPerInst = parseFloat(data.amount) / installments; // Or keep full amount? Standard is split or repeat. Assuming split for installment purchases, repeat for recurring. 
        // Logic: If installment > 1, assume purchase split. 
        // If user wants recurring (subscription), that's usually a different UI flow, but we will treat as split for "Compras parceladas"
        
        for (let i = 0; i < installments; i++) {
            const newDate = new Date(baseDate);
            newDate.setMonth(baseDate.getMonth() + i);
            
            const docRef = doc(transCol); // Auto ID
            const tData = {
                ...data,
                date: newDate.toISOString().slice(0, 10),
                amount: amountPerInst.toFixed(2), // Split value
                installmentInfo: installments > 1 ? `${i+1}/${installments}` : null,
                groupId: installments > 1 ? docRef.id : null // Link them if needed later
            };
            delete tData.installments; // Don't store aux field
            batch.set(docRef, tData);
        }
        await batch.commit();
    }
    setIsModalOpen(false);
    setEditingTransaction(null);
  };

  const handleDeleteTransaction = async (id) => {
      await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'transactions', id));
  };

  const handleStatusChange = async (t) => {
      const newStatus = t.status === 'pendente' ? 'pago' : 'pendente';
      await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'transactions', t.id), { status: newStatus });
  };

  const handleUpdateSettings = async (type, data) => {
      // type: categories, accounts, entities
      await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, type), data);
  };

  const handleUpdateBudget = async (data) => {
      await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'budgets'), data);
  }

  // RENDER
  if (loading) return <div className="flex h-screen items-center justify-center text-gray-500">Carregando sistema financeiro...</div>;

  return (
    <div className="flex h-screen bg-gray-100 font-sans text-gray-800">
      
      {/* SIDEBAR */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-16'} bg-gray-900 text-white transition-all duration-300 flex flex-col`}>
        <div className="p-4 flex items-center justify-between border-b border-gray-800">
           {sidebarOpen && <h1 className="font-bold text-lg tracking-wider text-blue-400">FIN.CONTROL</h1>}
           <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1 hover:bg-gray-800 rounded">
             <Menu size={20} />
           </button>
        </div>
        
        <nav className="flex-1 py-6 space-y-1">
          <NavParams active={view} setView={setView} open={sidebarOpen} id="dashboard" icon={LayoutDashboard} label="Visão Geral" />
          <NavParams active={view} setView={setView} open={sidebarOpen} id="receita" icon={ArrowUpCircle} label="A Receber" />
          <NavParams active={view} setView={setView} open={sidebarOpen} id="despesa" icon={ArrowDownCircle} label="A Pagar" />
          <NavParams active={view} setView={setView} open={sidebarOpen} id="transactions" icon={FileText} label="Extrato" />
          <NavParams active={view} setView={setView} open={sidebarOpen} id="cashflow" icon={TrendingUp} label="Fluxo de Caixa" />
          <NavParams active={view} setView={setView} open={sidebarOpen} id="reports" icon={IconPieChart} label="Relatórios" />
          <NavParams active={view} setView={setView} open={sidebarOpen} id="settings" icon={Settings} label="Configurações" />
        </nav>

        <div className="p-4 border-t border-gray-800 text-xs text-gray-500">
            {sidebarOpen && <p>ID Usuário: {user?.uid.slice(0,6)}...</p>}
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white shadow-sm h-16 flex items-center justify-between px-6">
            <h2 className="text-xl font-semibold text-gray-800 capitalize">
                {view === 'receita' ? 'Contas a Receber' : view === 'despesa' ? 'Contas a Pagar' : view === 'dashboard' ? 'Painel de Controle' : view}
            </h2>
            <div className="flex items-center gap-4">
                <Button onClick={() => { setEditingTransaction(null); setIsModalOpen(true); }} variant="primary">
                   <Plus size={18} className="inline mr-2"/> Novo Lançamento
                </Button>
            </div>
        </header>

        <main className="flex-1 overflow-auto p-6">
            {view === 'dashboard' && <Dashboard transactions={transactions} accounts={settings.accounts} settings={settings} />}
            
            {(view === 'receita' || view === 'despesa' || view === 'transactions') && (
                <TransactionList 
                    type={view === 'transactions' ? 'all' : view}
                    transactions={transactions}
                    settings={settings}
                    onAdd={(forcedType) => { setEditingTransaction(null); setIsModalOpen(true); }} // Pre-fill type could be added here
                    onEdit={(t) => { setEditingTransaction(t); setIsModalOpen(true); }}
                    onDelete={handleDeleteTransaction}
                    onStatusChange={handleStatusChange}
                />
            )}

            {view === 'cashflow' && <CashFlow transactions={transactions} accounts={settings.accounts} />}
            
            {view === 'reports' && <Reports transactions={transactions} settings={settings} budgets={budgets} />}

            {view === 'settings' && (
                <SettingsPanel 
                  settings={settings} 
                  onUpdateSettings={handleUpdateSettings} 
                  budgets={budgets} 
                  onUpdateBudget={handleUpdateBudget}
                />
            )}
        </main>
      </div>

      {/* MODAL */}
      <TransactionForm 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSubmit={handleSaveTransaction}
        settings={settings}
        initialData={editingTransaction}
      />

    </div>
  );
}

const NavParams = ({ active, setView, open, id, icon: Icon, label }) => (
  <button 
    onClick={() => setView(id)}
    className={`w-full flex items-center px-4 py-3 transition-colors ${active === id ? 'bg-blue-900 text-white border-r-4 border-blue-400' : 'text-gray-400 hover:bg-gray-800 hover:text-white'}`}
  >
    <Icon size={20} />
    {open && <span className="ml-3 text-sm font-medium">{label}</span>}
  </button>
);
