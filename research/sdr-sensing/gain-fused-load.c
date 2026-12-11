/* Original host-only RX unpack/metadata prototype; not an Xtensa patch. */
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <inttypes.h>

enum { D=64, L=1176, N=4096, UNKNOWN=256 };
typedef struct { uint32_t a,o,bad; } Lane;
typedef struct { Lane lanes[4]; uint16_t tail[19]; unsigned phase,cursor,run,prev,head; uint64_t next; int started; } Gate;
static void clear_lanes(Gate *g) {
    for(unsigned k=0;k<4;k++)g->lanes[k]=(Lane){UINT32_MAX,0,0};
}
static void reset(Gate *g,uint64_t start) {
    memset(g,0,sizeof *g); clear_lanes(g); g->next=start; g->started=1;
    g->head=g->prev=UNKNOWN; for(unsigned k=0;k<19;k++)g->tail[k]=UNKNOWN;
}
static int16_t scale(unsigned x) { return (int16_t)(((int)(x^512u)-512)*64); }
static unsigned code(Gate *g) {
    uint32_t a=UINT32_MAX,o=0,bad=0;
    for(unsigned k=0;k<4;k++){a&=g->lanes[k].a;o|=g->lanes[k].o;bad|=g->lanes[k].bad;}
    unsigned c=(o>>20)&255u;
    return !bad && !((a^o)&UINT32_C(0x0ff00000)) && (c==21||c==53||c==79)?c:UNKNOWN;
}
static inline void unpack_reduce(Gate *g,unsigned lane,uint32_t w,int16_t *i,int16_t *q) {
    *i=scale((w>>10)&1023u); *q=scale(w&1023u);
    Lane *s=&g->lanes[lane]; s->a&=w;s->o|=w;
    /* Before any optional rotation: -32768 and +32704 are raw ADC rails. */
    s->bad|=(unsigned)(*i==INT16_MIN)| (unsigned)(*q==INT16_MIN)|
            (unsigned)(*i==32704)| (unsigned)(*q==32704);
}
static unsigned block_end(Gate *g) {
    unsigned t=code(g),c=g->head==t?t:UNKNOWN;clear_lanes(g);
    g->run=c==UNKNOWN?0:c==g->prev?(g->run<19?g->run+1:19):1;g->prev=c;
    unsigned out=g->run>=18 && g->tail[(g->cursor+1)%19]==c?c:UNKNOWN;
    g->tail[g->cursor]=(uint16_t)t;g->cursor=(g->cursor+1)%19;return out;
}
/* Caller has already applied the actual upstream unit alignment/skip. Each
 * chunk is contiguous and contains ONLY real words, not vector lookahead.
 * Discontinuity or force resets history; new start must be on D grid.
 * Writes unrotated I/Q in physical lane order and one certificate per D words.
 * No sample index or output mutation on invalid input. Caller bounds arrays. */
static int feed(Gate *g,uint64_t first,const uint32_t *p,unsigned n,unsigned force,
                int16_t *i,int16_t *q,uint16_t *out,unsigned cap) {
    if(!n||first>UINT64_MAX-n||(g->started&&first<g->next))return -1;
    int restart=force||!g->started||first!=g->next;
    if(restart&&first%D)return -1;
    unsigned phase=restart?0:g->phase;
    if(((uint64_t)phase+n)/D>cap)return -1;
    if(restart)reset(g,first);
    unsigned k=0,m=0;
    while(k<n) {
        unsigned stop=g->phase<40?40:64,take=stop-g->phase;
        if(take>n-k)take=n-k;
        unsigned end=k+take;
        while(k<end && (g->phase&3u)) {unpack_reduce(g,g->phase&3u,p[k],i+k,q+k);k++;g->phase++;}
        while(end-k>=4) {
            for(unsigned lane=0;lane<4;lane++)unpack_reduce(g,lane,p[k+lane],i+k+lane,q+k+lane);
            k+=4;g->phase+=4;
        }
        while(k<end) {unpack_reduce(g,g->phase&3u,p[k],i+k,q+k);k++;g->phase++;}
        if(g->phase==40){g->head=code(g);clear_lanes(g);}
        if(g->phase==64){out[m++]=(uint16_t)block_end(g);g->phase=0;}
    }
    g->next=first+n;return (int)m;
}
static uint32_t state=6121107u;
static uint32_t rnd(void){state=state*1664525u+1013904223u;return state;}
static uint32_t pack(unsigned c,unsigned i,unsigned q){return ((rnd()>>28)<<28)|(c<<20)|(i<<10)|q;}
static unsigned oracle(const uint32_t *p,unsigned end,unsigned start){
    if(end-start<L)return UNKNOWN;
    unsigned c=(p[end-1]>>20)&255u;if(c!=21&&c!=53&&c!=79)return UNKNOWN;
    for(unsigned j=end-L;j<end;j++){
        unsigned i=(p[j]>>10)&1023u,q=p[j]&1023u;
        if(i==511||i==512||q==511||q==512||((p[j]>>20)&255u)!=c)return UNKNOWN;
    }return c;
}
int main(void){
    uint32_t p[N+4];int16_t i[N],q[N];uint16_t out[N/D];
    uint64_t base=UINT64_C(1)<<54,words=0,outputs=0,accepts=0,chunks=0,restarts=0;
    for(unsigned trial=0;trial<768;trial++){
        Gate g={0};unsigned kind=trial/64,phase=trial%64,at=1536+phase,start=0;
        for(unsigned j=0;j<N+4;j++){
            unsigned a=(rnd()>>16)%1022u,b=(rnd()>>16)%1022u;
            a+=a>=511?2:0;b+=b>=511?2:0;p[j]=pack(53,a,b);
        }
        /* Poison the four readable lookahead words; they are never observations. */
        for(unsigned j=N;j<N+4;j++)p[j]=pack(99,511,512);
        if(kind==0)p[at]=pack(21,0,0);
        if(kind==1)p[at]=pack(53,511,0);
        if(kind==2)p[at]=pack(53,512,0);
        if(kind==3)p[at]=pack(53,0,511);
        if(kind==4)p[at]=pack(53,0,512);
        if(kind==5)for(unsigned j=at;j<at+128;j++)p[j]=pack(99,0,0);
        if(kind==6)for(unsigned j=at;j<N;j++)p[j]=pack(79,0,0);
        for(unsigned pos=0;pos<N;){
            unsigned limit=N,force=0;
            if(kind==7||kind==8){
                if(pos<1536)limit=1536;
                else if(pos==1536){pos=1600;start=pos;restarts++;}
            }
            if(kind==9||kind==10){
                if(pos<1536)limit=1536;
                else if(pos==1536){force=1;start=pos;restarts++;}
            }
            unsigned n=kind==8||kind==10?1:1+(rnd()>>16)%257u;
            if(n>limit-pos)n=limit-pos;
            unsigned expected=(pos%D+n)/D;
            Gate saved=g;
            if(expected){assert(feed(&g,base+pos,p+pos,n,force,i,q,out,expected-1)==-1);assert(!memcmp(&g,&saved,sizeof g));}
            int m=feed(&g,base+pos,p+pos,n,force,i,q,out,N/D);assert(m==(int)expected);
            for(unsigned j=0;j<n;j++){
                int a=(int)((p[pos+j]>>10)&1023u),b=(int)(p[pos+j]&1023u);
                assert(i[j]==(a<512?a:a-1024)*64);assert(q[j]==(b<512?b:b-1024)*64);
            }
            unsigned end=(pos/D+1)*D;
            for(int j=0;j<m;j++,end+=D){unsigned truth=oracle(p,end,start);assert(out[j]==truth);outputs++;accepts+=truth!=UNKNOWN;}
            pos+=n;words+=n;chunks++;
        }
        Gate saved=g;assert(feed(&g,base,p,1,0,i,q,out,1)==-1);
        assert(feed(&g,base+N+1,p,1,1,i,q,out,1)==-1);
        assert(feed(&g,UINT64_MAX,p,1,0,i,q,out,1)==-1);assert(!memcmp(&g,&saved,sizeof g));
    }
    printf("seed=6121107 words=%" PRIu64 " chunks=%" PRIu64 " outputs=%" PRIu64 " accepts=%" PRIu64 " restarts=%" PRIu64 " state_bytes=%zu\n",words,chunks,outputs,accepts,restarts,sizeof(Gate));
}
