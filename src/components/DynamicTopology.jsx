import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  ReactFlow, 
  Controls, 
  Background, 
  useNodesState, 
  useEdgesState,
  ConnectionMode,
  Handle,
  Position
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

// Custom node components
const ServerNode = ({ data }) => {
  const statusColor = data.status === 'online' ? '#00d4aa' : '#ff6b6b';
  const bgColor = data.status === 'online' ? '#0a1f1c' : '#2a1616';
  
  return (
    <div className="custom-node server-node" style={{
      background: bgColor,
      border: `2px solid ${statusColor}`,
      borderRadius: '8px',
      padding: '10px',
      minWidth: '120px',
      color: '#ffffff'
    }}>
      <Handle type="target" position={Position.Top} />
      <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>{data.label}</div>
      <div style={{ fontSize: '12px', opacity: 0.8 }}>
        CPU: {data.meta?.cpu}%<br />
        Memory: {data.meta?.mem}%<br />
        Status: {data.status}
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
};

const DepartmentNode = ({ data }) => {
  const getStatusColor = (status) => {
    switch (status) {
      case 'online': return '#00d4aa';
      case 'warning': return '#ffa726';
      case 'offline': return '#ff6b6b';
      default: return '#666';
    }
  };
  
  const statusColor = getStatusColor(data.status);
  const bgColor = data.status === 'online' ? '#0a1f1c' : 
                  data.status === 'warning' ? '#2a1f0a' : '#2a1616';
  
  return (
    <div className="custom-node department-node" style={{
      background: bgColor,
      border: `3px solid ${statusColor}`,
      borderRadius: '12px',
      padding: '16px',
      minWidth: '180px',
      color: '#ffffff',
      boxShadow: `0 4px 20px ${statusColor}20`
    }}>
      <Handle type="target" position={Position.Top} />
      <div style={{ 
        fontWeight: 'bold', 
        fontSize: '16px', 
        marginBottom: '8px',
        color: statusColor
      }}>
        {data.label}
      </div>
      <div style={{ fontSize: '12px', opacity: 0.9 }}>
        <div>Hosts: {data.meta?.onlineHosts}/{data.meta?.totalHosts}</div>
        <div>Avg CPU: {data.meta?.avgCpu}%</div>
        <div>Avg Memory: {data.meta?.avgMem}%</div>
        <div style={{ 
          marginTop: '4px',
          padding: '2px 6px',
          borderRadius: '4px',
          background: statusColor + '20',
          color: statusColor,
          fontSize: '11px',
          fontWeight: 'bold'
        }}>
          {data.meta?.health?.toUpperCase()}
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
};

const LayerNode = ({ data }) => (
  <div className="custom-node layer-node" style={{
    background: '#1a1a2e',
    border: '2px solid #16213e',
    borderRadius: '12px',
    padding: '8px 16px',
    color: '#00d4aa',
    fontWeight: 'bold',
    fontSize: '14px'
  }}>
    <Handle type="target" position={Position.Left} />
    {data.label}
    <Handle type="source" position={Position.Right} />
  </div>
);

const nodeTypes = {
  'server': ServerNode,
  'server-down': ServerNode,
  'department': DepartmentNode,
  'layer': LayerNode
};

const DynamicTopology = ({ topology, height = 400, isBusinessView = false }) => {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedLayer, setSelectedLayer] = useState('all');

  // Process topology data into React Flow format
  const processedData = useMemo(() => {
    if (!topology || !topology.nodes) return { nodes: [], edges: [] };

    let processedNodes = topology.nodes.map(node => ({
      id: node.id,
      type: node.type,
      position: { x: node.x || 0, y: node.y || 0 },
      data: {
        label: node.label,
        status: node.status,
        meta: node.meta
      },
      hidden: selectedLayer !== 'all' && node.layer !== selectedLayer
    }));

    // For department view, add a title header
    if (selectedLayer === 'all' && topology.nodes.length > 0 && isBusinessView) {
      processedNodes.unshift({
        id: 'business-header',
        type: 'layer',
        position: { x: 200, y: 50 },
        data: { label: 'Department Overview' }
      });
    }

    // Add layer nodes if filtering to specific department
    if (selectedLayer !== 'all' && topology.layers) {
      const layer = topology.layers.find(l => l.name === selectedLayer);
      if (layer) {
        const headerLabel = isBusinessView ? `${layer.name} Department` : layer.name;
        processedNodes.unshift({
          id: 'layer-header',
          type: 'layer',
          position: { x: 100, y: 20 },
          data: { label: headerLabel }
        });
      }
    }

    const processedEdges = topology.edges?.map(edge => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: 'smoothstep',
      style: {
        stroke: edge.status === 'active' ? '#00d4aa' : '#666',
        strokeWidth: 3,
        strokeDasharray: edge.status === 'active' ? '0' : '5,5'
      },
      hidden: selectedLayer !== 'all' && 
        (!topology.nodes.find(n => n.id === edge.source)?.layer === selectedLayer ||
         !topology.nodes.find(n => n.id === edge.target)?.layer === selectedLayer)
    })) || [];

    return { nodes: processedNodes, edges: processedEdges };
  }, [topology, selectedLayer]);

  // Update React Flow when processed data changes
  useEffect(() => {
    setNodes(processedData.nodes);
    setEdges(processedData.edges);
  }, [processedData, setNodes, setEdges]);

  if (!topology || !topology.nodes || topology.nodes.length === 0) {
    const loadingTitle = isBusinessView ? '🏢 Loading Department View...' : '🔄 Loading Topology...';
    const loadingSubtitle = isBusinessView ? 'Generating business structure overview' : 'Generating network map from live data';
    
    return (
      <div style={{ 
        height, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        color: '#666',
        background: '#0f1419'
      }}>
        <div>
          <div style={{ fontSize: '18px', marginBottom: '8px' }}>{loadingTitle}</div>
          <div style={{ fontSize: '14px' }}>{loadingSubtitle}</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ height, position: 'relative' }}>
      {/* Department Filter */}
      {topology.layers && topology.layers.length > 0 && (
        <div style={{
          position: 'absolute',
          top: 10,
          right: 10,
          zIndex: 10,
          background: '#1a1a2e',
          padding: '8px',
          borderRadius: '6px',
          border: '1px solid #333'
        }}>
          <select
            value={selectedLayer}
            onChange={(e) => setSelectedLayer(e.target.value)}
            style={{
              background: '#0f1419',
              color: '#fff',
              border: '1px solid #333',
              borderRadius: '4px',
              padding: '4px 8px'
            }}
          >
            <option value="all">All Departments</option>
            {topology.layers.map(layer => (
              <option key={layer.id} value={layer.name}>{layer.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* React Flow Canvas */}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        connectionMode={ConnectionMode.Loose}
        fitView
        attributionPosition="bottom-left"
        style={{ background: '#0f1419' }}
      >
        <Background color="#333" gap={20} />
        <Controls 
          style={{
            background: '#1a1a2e',
            border: '1px solid #333'
          }}
        />
      </ReactFlow>

      {/* Topology Stats */}
      <div style={{
        position: 'absolute',
        bottom: 10,
        left: 10,
        background: '#1a1a2e',
        padding: '8px 12px',
        borderRadius: '6px',
        border: '1px solid #333',
        fontSize: '12px',
        color: '#00d4aa'
      }}>
        {nodes.filter(n => !n.hidden && (isBusinessView ? n.type === 'department' : true)).length} {isBusinessView ? 'Departments' : 'Nodes'} • {edges.filter(e => !e.hidden).length} Connections
        {selectedLayer !== 'all' && ` • ${isBusinessView ? 'Department' : 'Layer'}: ${selectedLayer}`}
      </div>
    </div>
  );
};

export default DynamicTopology;