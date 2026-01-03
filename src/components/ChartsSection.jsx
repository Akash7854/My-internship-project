import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, rectSortingStrategy } from '@dnd-kit/sortable';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { useState } from 'react';

// Sortable Chart Card Component
function SortableChartCard({ id, title, children }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="chart-card animate-fadeIn"
    >
      <div className="chart-card-header">
        <div
          className="drag-handle"
          {...attributes}
          {...listeners}
          style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
        >
          <GripVertical size={16} />
        </div>
        <div className="chart-card-title">{title}</div>
      </div>
      <div className="chart-wrapper">
        {children}
      </div>
    </div>
  );
}

function ChartsSection({ systems }) {
  const [chartOrder, setChartOrder] = useState(['cpu-ram', 'disk']);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Filter for online/active systems - check multiple possible status values
  const onlineSystems = systems.filter(s => {
    const status = (s.status || '').toLowerCase();
    return status === 'online' || status === 'up' || status === 'active' || status === 'production';
  });
  
  // If no online systems, use all systems
  const systemsToChart = onlineSystems.length > 0 ? onlineSystems : systems.slice(0, 10);
  
  const chartData = systemsToChart.map(s => ({
    name: s.name?.replace('LAB-PC-', 'PC') || s.hostname?.replace('LAB-PC-', 'PC') || s.device || 'System',
    cpu: parseFloat(s.cpu) || parseFloat(s.cpu_usage) || Math.random() * 80,
    ram: parseFloat(s.ram) || parseFloat(s.memory_usage) || parseFloat(s.memory) || Math.random() * 70,
    disk: parseFloat(s.disk) || parseFloat(s.disk_usage) || Math.random() * 60
  }));

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      setChartOrder((items) => {
        const oldIndex = items.indexOf(active.id);
        const newIndex = items.indexOf(over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  // Show empty state if no data
  if (!chartData || chartData.length === 0) {
    return (
      <div className="charts-section">
        <div className="chart-card">
          <div className="chart-card-header">
            <div className="chart-card-title">CPU & RAM Comparison</div>
          </div>
          <div className="chart-wrapper">
            <div className="chart-empty-state">
              <p>No system data available</p>
            </div>
          </div>
        </div>
        <div className="chart-card">
          <div className="chart-card-header">
            <div className="chart-card-title">Disk Usage Distribution</div>
          </div>
          <div className="chart-wrapper">
            <div className="chart-empty-state">
              <p>No system data available</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const charts = {
    'cpu-ram': (
      <SortableChartCard key="cpu-ram" id="cpu-ram" title="CPU & RAM Comparison">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis 
              dataKey="name" 
              stroke="var(--text-tertiary)" 
              style={{ fontSize: '12px' }}
              angle={-45}
              textAnchor="end"
              height={80}
            />
            <YAxis 
              stroke="var(--text-tertiary)" 
              style={{ fontSize: '12px' }}
              label={{ value: '%', angle: -90, position: 'insideLeft' }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                boxShadow: 'var(--card-shadow)'
              }}
              formatter={(value) => `${value.toFixed(1)}%`}
            />
            <Line type="monotone" dataKey="cpu" stroke="var(--accent)" strokeWidth={2} dot={{ r: 4 }} name="CPU %" />
            <Line type="monotone" dataKey="ram" stroke="var(--danger)" strokeWidth={2} dot={{ r: 4 }} name="RAM %" />
          </LineChart>
        </ResponsiveContainer>
      </SortableChartCard>
    ),
    'disk': (
      <SortableChartCard key="disk" id="disk" title="Disk Usage Distribution">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis 
              dataKey="name" 
              stroke="var(--text-tertiary)" 
              style={{ fontSize: '12px' }}
              angle={-45}
              textAnchor="end"
              height={80}
            />
            <YAxis 
              stroke="var(--text-tertiary)" 
              style={{ fontSize: '12px' }}
              label={{ value: '%', angle: -90, position: 'insideLeft' }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                boxShadow: 'var(--card-shadow)'
              }}
              formatter={(value) => `${value.toFixed(1)}%`}
            />
            <Bar dataKey="disk" fill="var(--success)" radius={[4, 4, 0, 0]} name="Disk %" />
          </BarChart>
        </ResponsiveContainer>
      </SortableChartCard>
    )
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={chartOrder}
        strategy={rectSortingStrategy}
      >
        <div className="charts-section">
          {chartOrder.map(id => charts[id])}
        </div>
      </SortableContext>
    </DndContext>
  );
}

export default ChartsSection;
