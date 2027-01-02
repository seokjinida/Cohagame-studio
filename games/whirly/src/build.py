from pathlib import Path as P
P('index.html').write_text(P('ui.html').read_text()+''.join('<script>\n'+P(n+'.js').read_text()+'\n</script>' for n in ['../../_common/meta','floor','objects','top','game']))
