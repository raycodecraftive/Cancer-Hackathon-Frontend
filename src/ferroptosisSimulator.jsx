import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Slider, Select, Button, Card, Row, Col, Typography } from 'antd';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { PlayCircleOutlined, PauseCircleOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;
const { Option } = Select;

// ========== SIMPLE HEATMAP COMPONENT ==========
const SimpleHeatmap = ({ data, cellSize, getColor }) => {
  if (!data || data.length === 0) return null;
  
  return (
    <div style={{ 
      display: 'grid', 
      gridTemplateColumns: `repeat(${data[0].length}, ${cellSize}px)`,
      gridTemplateRows: `repeat(${data.length}, ${cellSize}px)`,
      gap: '1px'
    }}>
      {data.flat().map((value, index) => (
        <div
          key={index}
          style={{
            width: cellSize,
            height: cellSize,
            backgroundColor: getColor(value),
            border: '1px solid rgba(0,0,0,0.1)',
            borderRadius: '2px'
          }}
          title={`Iron: ${value > 0 ? value.toFixed(1) + '%' : 'Dead Cell'}`}
        />
      ))}
    </div>
  );
};
// ========== END SIMPLE HEATMAP ==========

// Phenotype presets configuration
const PHENOTYPE_PRESETS = {
  AGGRESSIVE_MYC: {
    name: "AGGRESSIVE_MYC",
    params: {
      TfR1: 0.9,
      FPN: 0.2,
      ferritin: 0.3,
      GPX4: 0.4,
      ROS: 0.7,
      sensitivity: 0.8
    }
  },
  IRON_RESISTANT: {
    name: "IRON_RESISTANT",
    params: {
      TfR1: 0.4,
      FPN: 0.8,
      ferritin: 0.9,
      GPX4: 0.7,
      ROS: 0.3,
      sensitivity: 0.2
    }
  },
  LIVER_HCC: {
    name: "LIVER_HCC",
    params: {
      TfR1: 0.9,
      FPN: 0.2,
      ferritin: 0.9,
      GPX4: 0.5,
      ROS: 0.6,
      sensitivity: 0.6
    }
  },
  BREAST_TNBC: {
    name: "BREAST_TNBC",
    params: {
      TfR1: 0.95,
      FPN: 0.1,
      ferritin: 0.2,
      GPX4: 0.3,
      ROS: 0.85,
      sensitivity: 0.9
    }
  },
  PROSTATE: {
    name: "PROSTATE",
    params: {
      TfR1: 0.6,
      FPN: 0.1,
      ferritin: 0.7,
      GPX4: 0.6,
      ROS: 0.4,
      sensitivity: 0.5
    }
  },
  COLORECTAL: {
    name: "COLORECTAL",
    params: {
      TfR1: 0.8,
      FPN: 0.6,
      ferritin: 0.7,
      GPX4: 0.5,
      ROS: 0.5,
      sensitivity: 0.4
    }
  },
  LUNG_ADENO: {
    name: "LUNG_ADENO",
    params: {
      TfR1: 0.5,
      FPN: 0.5,
      ferritin: 0.6,
      GPX4: 0.9,
      ROS: 0.4,
      sensitivity: 0.3
    }
  }
};

// Therapy effects
const THERAPY_EFFECTS = {
  NONE: { ROS: 0, ironImport: 0, ferroptosis: 0 },
  ASCORBATE: { ROS: 0.6, ironImport: 0.2, ferroptosis: 0.4 },
  DFO: { ROS: -0.3, ironImport: -0.7, ferroptosis: -0.5 },
  ERASTIN: { ROS: 0.8, ironImport: 0, ferroptosis: 0.9 }
};

const FerroptosisSimulator = () => {
  const [selectedPhenotype, setSelectedPhenotype] = useState('AGGRESSIVE_MYC');
  const [timeSteps, setTimeSteps] = useState(100);
  const [currentStep, setCurrentStep] = useState(100);
  const [plotSize, setPlotSize] = useState(400);
  const [therapy, setTherapy] = useState('NONE');
  const [isRunning, setIsRunning] = useState(false);
  const [simulationData, setSimulationData] = useState([]);
  const [heatmapData, setHeatmapData] = useState([]);
  const [cellularGrid, setCellularGrid] = useState([]);
  
  const simulationInterval = useRef(null);

  const initializeSimulation = useCallback(() => {
    const gridSize = 20;
    const initialGrid = [];
    const phenotype = PHENOTYPE_PRESETS[selectedPhenotype];
    
    for (let i = 0; i < gridSize; i++) {
      const row = [];
      for (let j = 0; j < gridSize; j++) {
        const cell = {
          ironLevel: 0.3 + Math.random() * 0.2,
          ROS: phenotype.params.ROS * (0.8 + Math.random() * 0.4),
          alive: true,
          phenotypeParams: { ...phenotype.params }
        };
        row.push(cell);
      }
      initialGrid.push(row);
    }
    
    setCellularGrid(initialGrid);
    setCurrentStep(0);
    setSimulationData([]);
    
    const initialHeatmap = initialGrid.map(row => 
      row.map(cell => cell.alive ? cell.ironLevel * 100 : -1)
    );
    setHeatmapData(initialHeatmap);
  }, [selectedPhenotype]);

  useEffect(() => {
    initializeSimulation();
  }, [selectedPhenotype, timeSteps, initializeSimulation]);

  const updateSimulation = useCallback((step) => {
    const phenotype = PHENOTYPE_PRESETS[selectedPhenotype];
    const therapyEffect = THERAPY_EFFECTS[therapy];
    
    const newGrid = cellularGrid.map(row =>
      row.map(cell => {
        if (!cell.alive) return cell;
        
        const ironChange = (phenotype.params.TfR1 * 0.1) - (phenotype.params.FPN * 0.05);
        const newIron = Math.max(0, Math.min(1, cell.ironLevel + ironChange + therapyEffect.ironImport * 0.05));
        
        const ROSChange = (newIron * phenotype.params.ROS * 0.1) + therapyEffect.ROS * 0.1;
        const newROS = Math.max(0, Math.min(1, cell.ROS + ROSChange));
        
        const ferroptosisRisk = (newROS * phenotype.params.sensitivity) - (phenotype.params.GPX4 * 0.3);
        const survivalProbability = 1 - ferroptosisRisk + therapyEffect.ferroptosis * 0.1;
        const alive = Math.random() < survivalProbability || step < 20;
        
        return {
          ...cell,
          ironLevel: newIron,
          ROS: newROS,
          alive
        };
      })
    );
    
    setCellularGrid(newGrid);
    
    const newHeatmap = newGrid.map(row =>
      row.map(cell => cell.alive ? cell.ironLevel * 100 : -1)
    );
    setHeatmapData(newHeatmap);
    
    const aliveCount = newGrid.flat().filter(cell => cell.alive).length;
    const totalCells = newGrid.flat().length;
    const survivalRate = (aliveCount / totalCells) * 100;
    
    setSimulationData(prev => [
      ...prev,
      { 
        time: step, 
        survival: survivalRate,
        averageIron: newGrid.flat().reduce((sum, cell) => sum + cell.ironLevel, 0) / totalCells * 100,
        averageROS: newGrid.flat().reduce((sum, cell) => sum + cell.ROS, 0) / totalCells * 100
      }
    ]);
  }, [cellularGrid, selectedPhenotype, therapy]);

  useEffect(() => {
    if (isRunning && currentStep < timeSteps) {
      simulationInterval.current = setInterval(() => {
        setCurrentStep(prev => {
          const nextStep = prev + 1;
          if (nextStep >= timeSteps) {
            setIsRunning(false);
            return timeSteps;
          }
          updateSimulation(nextStep);
          return nextStep;
        });
      }, 100);
    } else {
      clearInterval(simulationInterval.current);
    }

    return () => clearInterval(simulationInterval.current);
  }, [isRunning, currentStep, timeSteps, updateSimulation]);

  const handleRunSimulation = () => {
    if (currentStep >= timeSteps) {
      initializeSimulation();
    }
    setIsRunning(true);
  };

  const handlePauseSimulation = () => {
    setIsRunning(false);
  };

  const handleTimeSliderChange = (value) => {
    setCurrentStep(value);
  };

  const getHeatmapColor = (value) => {
    if (value < 0) return '#000000';
    if (value < 20) return '#4575b4';
    if (value < 40) return '#91bfdb'; 
    if (value < 60) return '#e0f3f8';
    if (value < 80) return '#fee090';
    return '#fc8d59';
  };

  const phenotypeOptions = Object.keys(PHENOTYPE_PRESETS).map(key => (
    <Option key={key} value={key}>{PHENOTYPE_PRESETS[key].name}</Option>
  ));

  const therapyOptions = Object.keys(THERAPY_EFFECTS).map(key => (
    <Option key={key} value={key}>{key}</Option>
  ));

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <Title level={2}>Ferroptosis Phenotype Simulator</Title>
      
      <Card style={{ marginBottom: '20px' }}>
        <Row gutter={[16, 16]} align="middle">
          <Col span={6}>
            <div>
              <Text strong>Phenotype Preset:</Text>
              <Select
                style={{ width: '100%', marginTop: '8px' }}
                value={selectedPhenotype}
                onChange={setSelectedPhenotype}
              >
                {phenotypeOptions}
              </Select>
            </div>
          </Col>
          
          <Col span={6}>
            <div>
              <Text strong>Therapy Type:</Text>
              <Select
                style={{ width: '100%', marginTop: '8px' }}
                value={therapy}
                onChange={setTherapy}
              >
                {therapyOptions}
              </Select>
            </div>
          </Col>
          
          <Col span={6}>
            <div>
              <Text strong>Time Steps: {timeSteps}</Text>
              <Slider
                min={10}
                max={100}
                value={timeSteps}
                onChange={setTimeSteps}
                style={{ marginTop: '8px' }}
              />
            </div>
          </Col>
          
          <Col span={6}>
            <div>
              <Text strong>Plot Size: {plotSize}px</Text>
              <Slider
                min={200}
                max={600}
                value={plotSize}
                onChange={setPlotSize}
                style={{ marginTop: '8px' }}
              />
            </div>
          </Col>
        </Row>
        
        <Row style={{ marginTop: '20px' }}>
          <Col span={24}>
            <Button 
              type="primary" 
              icon={isRunning ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              onClick={isRunning ? handlePauseSimulation : handleRunSimulation}
              style={{ marginRight: '10px' }}
            >
              {isRunning ? 'Pause' : 'Run Simulation'}
            </Button>
            <Button onClick={initializeSimulation}>
              Reset
            </Button>
            <Text style={{ marginLeft: '20px' }}>
              Current Step: {currentStep}/{timeSteps}
            </Text>
          </Col>
        </Row>
      </Card>
      
      <Card style={{ marginBottom: '20px' }}>
        <Title level={4}>Cellular Iron Levels Heatmap (t={currentStep})</Title>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div 
            style={{ 
              width: `${plotSize}px`, 
              height: `${plotSize}px`,
              border: '1px solid #ddd'
            }}
          >
            {/* USING SimpleHeatmap INSTEAD OF HeatMapGrid */}
            <SimpleHeatmap 
              data={heatmapData} 
              cellSize={plotSize/20} 
              getColor={getHeatmapColor} 
            />
          </div>
        </div>
        
        <div style={{ marginTop: '20px' }}>
          <Text strong>Time Step Control:</Text>
          <Slider
            min={0}
            max={timeSteps}
            value={currentStep}
            onChange={handleTimeSliderChange}
            style={{ marginTop: '8px' }}
          />
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', marginRight: '20px' }}>
            <div style={{ width: '20px', height: '20px', backgroundColor: '#4575b4', marginRight: '5px' }}></div>
            <Text>Low Iron</Text>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', marginRight: '20px' }}>
            <div style={{ width: '20px', height: '20px', backgroundColor: '#e0f3f8', marginRight: '5px' }}></div>
            <Text>Medium Iron</Text>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', marginRight: '20px' }}>
            <div style={{ width: '20px', height: '20px', backgroundColor: '#fc8d59', marginRight: '5px' }}></div>
            <Text>High Iron</Text>
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: '20px', height: '20px', backgroundColor: '#000000', marginRight: '5px' }}></div>
            <Text>Dead Cell</Text>
          </div>
        </div>
      </Card>
      
      <Card>
        <Title level={4}>Survival Curve & Metrics</Title>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={simulationData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis 
              dataKey="time" 
              label={{ value: 'Time Steps', position: 'insideBottom', offset: -5 }}
            />
            <YAxis 
              label={{ value: 'Percentage (%)', angle: -90, position: 'insideLeft' }}
              domain={[0, 100]}
            />
            <Tooltip />
            <Legend />
            <Line 
              type="monotone" 
              dataKey="survival" 
              name="Cell Survival (%)" 
              stroke="#8884d8" 
              strokeWidth={2}
              dot={false}
            />
            <Line 
              type="monotone" 
              dataKey="averageIron" 
              name="Average Iron (%)" 
              stroke="#82ca9d" 
              strokeWidth={2}
              dot={false}
            />
            <Line 
              type="monotone" 
              dataKey="averageROS" 
              name="Average ROS (%)" 
              stroke="#ff7300" 
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
        
        <div style={{ marginTop: '20px' }}>
          <Title level={5}>Current Phenotype Parameters:</Title>
          <Row gutter={[16, 8]}>
            {Object.entries(PHENOTYPE_PRESETS[selectedPhenotype].params).map(([key, value]) => (
              <Col span={4} key={key}>
                <div style={{ textAlign: 'center' }}>
                  <Text strong>{key}</Text>
                  <div style={{ 
                    height: '20px', 
                    background: `linear-gradient(to right, #4575b4 0%, #4575b4 ${value * 100}%, #eee ${value * 100}%, #eee 100%)`,
                    marginTop: '5px',
                    borderRadius: '3px'
                  }}></div>
                  <Text>{Math.round(value * 100)}%</Text>
                </div>
              </Col>
            ))}
          </Row>
        </div>
      </Card>
    </div>
  );
};

export default FerroptosisSimulator;