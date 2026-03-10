import { useState, useEffect, useRef } from 'react'
import * as d3 from 'd3'
import './App.css'

const BarChart = ({ data }) => {
  const svgRef = useRef()

  useEffect(() => {
    if (!data || data.length === 0) return

    const margin = { top: 20, right: 30, bottom: 40, left: 90 }
    const width = 400 - margin.left - margin.right
    const height = 300 - margin.top - margin.bottom

    const svg = d3.select(svgRef.current)
    svg.selectAll("*").remove()

    const g = svg
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`)

    const x = d3.scaleLinear()
      .domain([0, d3.max(data, d => d.value)])
      .range([0, width])

    const y = d3.scaleBand()
      .domain(data.map(d => d.label))
      .range([0, height])
      .padding(0.1)

    g.append("g")
      .call(d3.axisLeft(y))

    g.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x))

    g.selectAll("rect")
      .data(data)
      .enter()
      .append("rect")
      .attr("x", x(0))
      .attr("y", d => y(d.label))
      .attr("width", d => x(d.value))
      .attr("height", y.bandwidth())
      .attr("fill", "#69b3a2")
  }, [data])

  return <svg ref={svgRef}></svg>
}

const DoughnutChart = ({ data }) => {
  const svgRef = useRef()

  useEffect(() => {
    if (!data || data.length === 0) return

    const width = 300
    const height = 300
    const margin = 40
    const radius = Math.min(width, height) / 2 - margin

    const svg = d3.select(svgRef.current)
    svg.selectAll("*").remove()

    const g = svg
      .attr("width", width)
      .attr("height", height)
      .append("g")
      .attr("transform", `translate(${width / 2},${height / 2})`)

    const color = d3.scaleOrdinal()
      .domain(data.map(d => d.label))
      .range(d3.schemeSet2)

    const pie = d3.pie()
      .value(d => d.value)
    
    const data_ready = pie(data)

    const arc = d3.arc()
      .innerRadius(radius * 0.5)
      .outerRadius(radius * 0.8)

    g.selectAll('path')
      .data(data_ready)
      .enter()
      .append('path')
      .attr('d', arc)
      .attr('fill', d => color(d.data.label))
      .attr("stroke", "white")
      .style("stroke-width", "2px")
      .style("opacity", 0.7)

    // Add labels
    const outerArc = d3.arc()
      .innerRadius(radius * 0.9)
      .outerRadius(radius * 0.9)

    g.selectAll('allPolylines')
      .data(data_ready)
      .enter()
      .append('polyline')
      .attr("stroke", "black")
      .style("fill", "none")
      .attr("stroke-width", 1)
      .attr('points', function(d) {
        const posA = arc.centroid(d)
        const posB = outerArc.centroid(d)
        const posC = outerArc.centroid(d)
        const midangle = d.startAngle + (d.endAngle - d.startAngle) / 2
        posC[0] = radius * 0.95 * (midangle < Math.PI ? 1 : -1)
        return [posA, posB, posC]
      })

    g.selectAll('allLabels')
      .data(data_ready)
      .enter()
      .append('text')
      .text(d => d.data.label)
      .attr('transform', function(d) {
        const pos = outerArc.centroid(d)
        const midangle = d.startAngle + (d.endAngle - d.startAngle) / 2
        pos[0] = radius * 0.99 * (midangle < Math.PI ? 1 : -1)
        return `translate(${pos})`
      })
      .style('text-anchor', function(d) {
        const midangle = d.startAngle + (d.endAngle - d.startAngle) / 2
        return (midangle < Math.PI ? 'start' : 'end')
      })
      .style('font-size', '10px')

  }, [data])

  return <svg ref={svgRef}></svg>
}

function App() {
  const [username, setUsername] = useState('')
  const [userData, setUserData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [reposData, setReposData] = useState([])
  
  // Comparison state
  const [compUser1, setCompUser1] = useState('')
  const [compUser2, setCompUser2] = useState('')
  const [compData1, setCompData1] = useState(null)
  const [compData2, setCompData2] = useState(null)
  const [compLoading, setCompLoading] = useState(false)

  const fetchUser = async (user) => {
    if (!user) return null;
    try {
      const profileRes = await fetch(`https://api.github.com/users/${user}`)
      if (!profileRes.ok) throw new Error('User not found')
      const profile = await profileRes.json()
      
      const reposRes = await fetch(`https://api.github.com/users/${user}/repos?per_page=100`)
      const repos = await reposRes.json()
      
      return { profile, repos }
    } catch (err) {
      console.error(err)
      return null
    }
  }

  const handleSearch = async () => {
    setLoading(true)
    const data = await fetchUser(username)
    if (data) {
      setUserData(data.profile)
      setReposData(data.repos)
    } else {
      alert('User not found')
    }
    setLoading(false)
  }

  const handleCompare = async () => {
    setCompLoading(true)
    const data1 = await fetchUser(compUser1)
    const data2 = await fetchUser(compUser2)
    
    if (data1 && data2) {
      setCompData1(data1)
      setCompData2(data2)
    } else {
      alert('One or both users not found')
    }
    setCompLoading(false)
  }

  const processLanguageData = (repos) => {
    const counts = {}
    repos.forEach(repo => {
      if (repo.language) {
        counts[repo.language] = (counts[repo.language] || 0) + 1
      }
    })
    return Object.entries(counts).map(([label, value]) => ({ label, value })).sort((a,b) => b.value - a.value).slice(0, 5)
  }

  const processStarData = (repos) => {
    // Top 5 repos by stars
    return repos
      .sort((a, b) => b.stargazers_count - a.stargazers_count)
      .slice(0, 5)
      .map(repo => ({ label: repo.name, value: repo.stargazers_count }))
  }

  const processForkData = (repos) => {
    const forks = repos.filter(r => r.fork).length
    const sources = repos.length - forks
    return [
      { label: 'Source', value: sources },
      { label: 'Fork', value: forks }
    ]
  }

  const calculateTotalStars = (repos) => repos.reduce((acc, repo) => acc + repo.stargazers_count, 0)

  // Comparison Logic
  const getWinner = (val1, val2) => {
    if (val1 > val2) return 'win';
    if (val2 > val1) return 'loss';
    return 'draw';
  }

  return (
    <div className="App">
      <h1>GitHub User Analytics</h1>
      
      <section className="search-section">
        <div className="input-group">
          <input 
            value={username} 
            onChange={(e) => setUsername(e.target.value)} 
            placeholder="Enter GitHub Username" 
          />
          <button onClick={handleSearch} disabled={loading}>
            {loading ? 'Loading...' : 'Analyze User'}
          </button>
        </div>

        {userData && (
          <div className="user-info">
            <img src={userData.avatar_url} alt={userData.login} className="avatar" />
            <h2>{userData.name || userData.login}</h2>
            <ul className="stats-list">
              <li><strong>Followers:</strong> {userData.followers}</li>
              <li><strong>Following:</strong> {userData.following}</li>
              <li><strong>Public Repos:</strong> {userData.public_repos}</li>
              <li><strong>Location:</strong> {userData.location || 'N/A'}</li>
              <li><strong>Total Stars:</strong> {calculateTotalStars(reposData)}</li>
            </ul>

            <div className="charts-container">
              <div className="chart-box">
                <h3>Top Languages</h3>
                <BarChart data={processLanguageData(reposData)} />
              </div>
              <div className="chart-box">
                <h3>Top Starred Repos</h3>
                <DoughnutChart data={processStarData(reposData)} />
              </div>
              <div className="chart-box">
                <h3>Repository Types</h3>
                <DoughnutChart data={processForkData(reposData)} />
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="comparison-section">
        <h2>Compare Users</h2>
        <div className="input-group">
          <input 
            value={compUser1} 
            onChange={(e) => setCompUser1(e.target.value)} 
            placeholder="User 1" 
          />
          <input 
            value={compUser2} 
            onChange={(e) => setCompUser2(e.target.value)} 
            placeholder="User 2" 
          />
          <button onClick={handleCompare} disabled={compLoading}>
            {compLoading ? 'Comparing...' : 'Compare'}
          </button>
        </div>

        {compData1 && compData2 && (
          <div className="comparison-grid">
            {[compData1, compData2].map((data, i) => {
              const other = i === 0 ? compData2 : compData1
              const stars = calculateTotalStars(data.repos)
              const otherStars = calculateTotalStars(other.repos)
              const repos = data.profile.public_repos
              const otherRepos = other.profile.public_repos
              
              return (
                <div key={i} className="comparison-card">
                  <h3>{data.profile.login}</h3>
                  <img src={data.profile.avatar_url} alt="avatar" style={{width: '80px', borderRadius: '50%'}}/>
                  
                  <p style={{fontWeight: stars > otherStars ? 'bold' : 'normal', color: stars > otherStars ? 'green' : 'inherit'}}>
                    Total Stars: {stars} {stars > otherStars ? '🏆' : ''}
                  </p>
                  
                  <p style={{fontWeight: repos > otherRepos ? 'bold' : 'normal', color: repos > otherRepos ? 'green' : 'inherit'}}>
                    Repositories (Activity): {repos} {repos > otherRepos ? '🏆' : ''}
                  </p>
                  
                  <p>Followers: {data.profile.followers}</p>

                  <h4>Top Languages:</h4>
                  <ul>
                    {processLanguageData(data.repos).map(l => (
                      <li key={l.label}>{l.label}: {l.value}</li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default App



