---
layout: about
title: About
permalink: /
subtitle: 

profile:
  align: left
  image: prof_pic.jpeg
  image_circular: false  # crops the image to make it circular
  more_info: #>
    #<p style="font-style: italic; font-size: smaller;">Bogotá, Colombia</p>

projects: true  # includes a list of projects
news: true  # includes a list of news items
latest_posts: false  # includes a list of the newest posts
selected_papers: true # includes a list of papers marked as "selected={true}"
social: true  # includes social icons at the bottom of the page
---

<style>
  .profile-section {
    display: flex;
    gap: 2rem;
    align-items: flex-start;
    margin-bottom: 2rem;
  }
  
  .profile-image-container {
    flex-shrink: 0;
    width: 280px;
  }
  
  .profile-image-container img {
    width: 100%;
    height: auto;
    border-radius: 8px;
  }
  
  /* Golden-ratio type scale (phi = 1.618): 1rem body, sqrt(phi) section heading, phi tagline */
  .profile-content {
    --phi: 1.618;
    flex: 1;
    text-align: justify;
    hyphens: auto;
    -webkit-hyphens: auto;
  }

  .profile-content p {
    font-size: 1rem;
    line-height: 1.618;
  }

  .profile-meta {
    font-size: 0.786rem !important; /* 1 / sqrt(phi) */
    font-style: italic;
    margin-bottom: 0.5rem;
  }

  .profile-tagline {
    font-size: 1.618rem !important; /* phi */
    line-height: 1.236 !important;
    letter-spacing: -0.01em;
    text-align: left;
    margin-bottom: 1rem;
  }

  /* Code-style highlights in the bio: very light translucent grey chip */
  .profile-content code {
    background-color: rgba(0, 0, 0, 0.055);
    border-radius: 4px;
    padding: 1px 5px;
  }

  html[data-theme='dark'] .profile-content code {
    background-color: rgba(255, 255, 255, 0.08);
  }

  .profile-content a.code-link,
  .profile-content a.code-link:hover {
    text-decoration: none;
  }

  .profile-content a.code-link:hover code {
    background-color: rgba(0, 0, 0, 0.1);
  }

  html[data-theme='dark'] .profile-content a.code-link:hover code {
    background-color: rgba(255, 255, 255, 0.14);
  }

  .profile-meta-sep {
    font-style: normal;
    margin: 0 0.15rem;
  }

  .expertise-heading {
    font-size: 1.272rem; /* sqrt(phi) */
    margin-bottom: 0.618rem;
  }
  
  .expertise-section {
    margin-top: 1.5rem;
    margin-bottom: 1rem;
  }
  
  .expertise-tags-container {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-top: 1rem;
    width: 100%;
    justify-content: center;
  }
  
  .expertise-tag {
    flex: 1;
    min-width: 0;
    padding: 0.4em 0.6em;
    border-radius: 6px;
    font-weight: 500;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.3s ease;
    color: #fff;
    box-shadow: 0 2px 6px rgba(0,0,0,0.15);
    border: none;
    text-align: center;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  
  .expertise-tag:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 10px rgba(0,0,0,0.2);
    opacity: 0.95;
  }
  
  .expertise-tag.active {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  }
  
  .expertise-description {
    margin-top: 1rem;
    padding: 1rem;
    background-color: var(--global-code-bg-color);
    border-radius: 6px;
    border-left: 3px solid var(--global-theme-color);
    display: none;
    animation: fadeIn 0.3s ease;
  }
  
  .expertise-description.show {
    display: block;
  }
  
  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: translateY(-10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  
  html[data-theme='dark'] .expertise-tag {
    box-shadow: 0 2px 8px rgba(255, 142, 142, 0.3) !important;
  }
  
  html[data-theme='dark'] .expertise-tag:hover,
  html[data-theme='dark'] .expertise-tag.active {
    box-shadow: 0 4px 12px rgba(255, 142, 142, 0.5) !important;
  }
  
  html[data-theme='dark'] .expertise-description {
    background-color: var(--global-code-bg-color);
    border-left-color: var(--global-theme-color);
  }
  
  @media (max-width: 768px) {
    .profile-section {
      flex-direction: column;
      align-items: center;
    }
    .profile-image-container {
      width: 200px;
    }
    .profile-tagline {
      font-size: 1.272rem !important;
    }
    .expertise-tag {
      flex: 1 1 calc(50% - 0.375rem);
      min-width: 100px;
      font-size: 0.8rem;
      padding: 0.35em 0.5em;
    }
  }
</style>

<div class="profile-section">
  <div class="profile-image-container">
    {%- assign profile_image_path = page.profile.image | prepend: 'assets/img/' -%}
    {% include figure.html
      path=profile_image_path
      class="img-fluid z-depth-1 rounded"
      alt=page.profile.image
      cache_bust=true %}
  </div>
  <div class="profile-content">
    <p class="profile-meta"> 
      In: Brooklyn, New York <span class="profile-meta-sep">|</span>
      <a href="https://github.com/anfelipecb" style="color: inherit; text-decoration: none; font-style: normal; font-weight: bold;">
        <i class="fab fa-github"></i> GitHub
      </a>
    </p>
    <p class="profile-tagline">Building Data &amp; AI Systems for Social Impact</p>
    <p>I'm a spatial data scientist and developer with 10+ years of experience building data pipelines, machine learning models, and the applications that put them to work. I'm currently a Data Scientist in the Office of the First Deputy Mayor of <a href="https://www.nyc.gov/" target="_blank" rel="noopener noreferrer">New York City</a>, where I help improve efficiency across City agencies and support the implementation of Executive Order 12 through rigorous data pipelines and decision tools. I also founded <a class="code-link" href="https://iteranova.vercel.app/" target="_blank" rel="noopener noreferrer"><code>Iteranova</code></a>, where I help organizations and small businesses reach their potential through data-informed decisions and iterative innovation. Before that, I built recidivism risk models at Colombia's Attorney General's Office, led analytics teams at the national education evaluation institute (ICFES), and built geospatial pipelines for the World Bank and the Inter-American Development Bank. I hold an MS in Computational Analysis &amp; Public Policy from the <a href="https://capp.uchicago.edu/">University of Chicago</a>, where I was a Teaching Assistant for Machine Learning, and I taught spatial data science in Python as a lecturer and Teaching Assistant at <a href="https://economia.uniandes.edu.co/" target="_blank" rel="noopener noreferrer">Universidad de los Andes</a>.</p>
    
    <div class="expertise-section">
      <h3 class="expertise-heading">Areas of Expertise</h3>
      <div class="expertise-tags-container" id="expertise-tags"></div>
      <div class="expertise-description" id="expertise-description"></div>
    </div>
  </div>
</div>

<script src="https://cdn.jsdelivr.net/npm/d3@{{ site.d3.version }}/dist/d3.min.js" integrity="{{ site.d3.integrity }}" crossorigin="anonymous"></script>
<script>
  const expertise = [
    {
      title: "Machine Learning & AI",
      description: "Risk models for pretrial decisions with XGBoost (AUC 0.77 to 0.89 at the Attorney General's Office, 0.79 on a sealed holdout in 2026), ensemble conflict prediction from satellite data (92.3% accuracy), and LLM features measured before they ship: Nexo's AI bias check flagged 89% of subtle bias that keyword rules missed, with 2% false alarms."
    },
    {
      title: "Spatial Data Science",
      description: "Geospatial pipelines over 250+ GB of satellite and climate rasters across 20+ countries for the World Bank and IDB, linking imagery to household surveys for research published in peer-reviewed journals."
    },
    {
      title: "Data Engineering",
      description: "Distributed data collection on Railway (Docker, Postgres work queues, up to 40 parallel workers) feeding Parquet and DuckDB analytics, plus AWS pipelines serving 20M+ student assessment records."
    },
    {
      title: "Product & Deployment",
      description: "Full-stack tools built with the people who use them: React and Supabase apps with a Chrome extension that connects to a legacy government system with no API, and City Hall data tools shipped through 17 releases after four rounds of leadership feedback."
    },
    {
      title: "Leadership & Teaching",
      description: "Led analytics teams at ICFES; Teaching Assistant for Machine Learning and the Data Science Clinic at the University of Chicago; lecturer and Teaching Assistant in spatial data science with Python at Universidad de los Andes; founder of Agents4Good, a UChicago community on agentic AI."
    }
  ];

  // Color palette: beige, sage green, coral, light blue, salmon
  const colors = ['#E8DCC8', '#B8C9B8', '#E88B8F', '#B8D4D8', '#FFA07A'];
  
  const container = d3.select('#expertise-tags');
  const descriptionDiv = d3.select('#expertise-description');
  let activeTag = null;
  
  const tags = container.selectAll('.expertise-tag')
    .data(expertise)
    .enter()
    .append('div')
    .attr('class', 'expertise-tag')
    .style('background-color', (d, i) => colors[i % colors.length])
    .style('color', (d, i) => {
      // Use dark text for light backgrounds
      const bgColor = colors[i % colors.length];
      if (bgColor === '#E8DCC8' || bgColor === '#B8C9B8' || bgColor === '#B8D4D8') {
        return '#2C3E50'; // Dark charcoal for light backgrounds
      }
      return '#fff'; // White for darker backgrounds
    })
    .text(d => d.title)
    .on('click', function(event, d) {
      // Remove active class from all tags
      tags.classed('active', false);
      
      // Toggle active state
      if (activeTag === d.title) {
        // If clicking the same tag, hide description
        activeTag = null;
        descriptionDiv.classed('show', false);
      } else {
        // Show new description
        activeTag = d.title;
        d3.select(this).classed('active', true);
        descriptionDiv
          .html(d.description)
          .classed('show', true);
      }
    });
</script>

You can find my updated CV [here](assets/pdf/Camacho_CV_Base.pdf)
