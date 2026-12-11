/* Portable logical four-word vector model, not target assembly or a firmware patch. */
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include <inttypes.h>
#include <string.h>
#include <limits.h>

enum { BANK=16384, D=64, L=1176, UNKNOWN=256 };
typedef struct { uint32_t a[4],o[4]; int16_t lo[8],hi[8]; } Extrema;
static void init(Extrema *e){
    for(unsigned j=0;j<4;j++){e->a[j]=UINT32_MAX;e->o[j]=0;}
    for(unsigned j=0;j<8;j++){e->lo[j]=INT16_MAX;e->hi[j]=INT16_MIN;}
}
static int16_t scaled(unsigned x){return (int16_t)(((int)(x^512u)-512)*64);}
static void update(Extrema *e,unsigned lane,uint32_t w){
    e->a[lane]&=w;e->o[lane]|=w;
    int16_t x[2]={scaled(w&1023u),scaled((w>>10)&1023u)};
    for(unsigned k=0;k<2;k++){
        unsigned z=2*lane+k;
        if(x[k]<e->lo[z])e->lo[z]=x[k];
        if(x[k]>e->hi[z])e->hi[z]=x[k];
    }
}
static unsigned finish(const Extrema *e){
    uint32_t a=UINT32_MAX,o=0;
    for(unsigned j=0;j<4;j++){a&=e->a[j];o|=e->o[j];}
    for(unsigned j=0;j<8;j++)if(e->lo[j]==INT16_MIN||e->hi[j]==32704)return UNKNOWN;
    unsigned c=(o>>20)&255u;
    return !((a^o)&0x0ff00000u)&&(c==21||c==53||c==79)?c:UNKNOWN;
}
static uint32_t rng=6121108u;
static uint32_t rnd(void){rng=rng*1664525u+1013904223u;return rng;}
static uint32_t pack(unsigned c,unsigned i,unsigned q){return ((rnd()>>28)<<28)|(c<<20)|(i<<10)|q;}
static unsigned good(unsigned x){x%=1022;return x+(x>=511?2:0);}
static unsigned oracle(const uint32_t *p,unsigned n){
    unsigned c=(p[0]>>20)&255u;if(c!=21&&c!=53&&c!=79)return UNKNOWN;
    for(unsigned j=0;j<n;j++){
        unsigned a=p[j]&1023u,b=(p[j]>>10)&1023u;
        if(a==511||a==512||b==511||b==512||((p[j]>>20)&255u)!=c)return UNKNOWN;
    }return c;
}
/* Model aligned loads and logical reconstruction, not PIE instruction execution.
 * Physical loads include alignment prefix and final lookahead. Reduce only logical words.
 * Input bank is fully allocated and start+take<=BANK. phase is FIR buffer alignment. */
static void consume(Extrema *e,const uint32_t *p,unsigned start,unsigned take,unsigned phase,
                    uint64_t *vectors,uint64_t *scalar,uint64_t *physical){
    unsigned done=0;
    while((phase&7u)&&done<take){update(e,done&3u,p[start+done]);done++;phase++;(*scalar)++;}
    unsigned groups=(take-done)/8;
    if(groups&&start+done+8*groups+4>BANK)groups--;
    if(groups){
        unsigned base=(start+done)&~3u,offset=(start+done)&3u;
        uint32_t prev[4],next[4];assert(base+4<=BANK);
        memcpy(prev,p+base,sizeof prev);*physical+=4;
        for(unsigned v=0;v<2*groups;v++){
            base+=4;assert(base+4<=BANK);memcpy(next,p+base,sizeof next);*physical+=4;
            for(unsigned j=0;j<4;j++){
                unsigned k=offset+j;uint32_t w=k<4?prev[k]:next[k-4];
                assert(w==p[start+done+j]);update(e,j,w);
            }
            memcpy(prev,next,sizeof prev);done+=4;(*vectors)++;
        }
    }
    while(done<take){update(e,done&3u,p[start+done]);done++;(*scalar)++;}
}
int main(void){
    Extrema e;uint64_t exhaustive=0,tiles=0,windows=0,accepted=0,vec=0,scalar=0,physical=0,naive=0;
    for(unsigned i=0;i<1024;i++)for(unsigned q=0;q<1024;q++){
        uint32_t w=pack(53,i,q);init(&e);update(&e,0,w);
        assert(finish(&e)==oracle(&w,1));exhaustive++;
    }
    static uint32_t bank[BANK];
    /* Every raw-code combination is above; here sweep logical start, FIR phase,
       tile length, bank end, and poisoned physical lookahead. */
    for(unsigned off=0;off<4;off++)for(unsigned phase=0;phase<8;phase++)
    for(unsigned n=1;n<=128;n++)for(unsigned kind=0;kind<6;kind++){
        unsigned start=kind==5?BANK-n:64+off;
        for(unsigned j=start&~3u;j<start+n+4&&j<BANK;j++)bank[j]=pack(99,511,512);
        for(unsigned j=0;j<n;j++)bank[start+j]=pack(53,good(rnd()>>16),good(rnd()>>16));
        unsigned k=(rnd()>>16)%n;
        if(kind==1)bank[start+k]=pack(21,0,0);
        if(kind==2)bank[start+k]=pack(53,511,0);
        if(kind==3)bank[start+k]=pack(53,0,512);
        if(kind==4)for(unsigned j=0;j<n;j++)bank[start+j]=pack(79,0,0);
        init(&e);consume(&e,bank,start,n,phase,&vec,&scalar,&physical);
        assert(finish(&e)==oracle(bank+start,n));tiles++;
        if(kind==0 && start+n<BANK){assert(oracle(bank+start,n)==53);assert(oracle(bank+start,n+1)==UNKNOWN);naive++;}
    }
    /* Exact 1176 support: oldest 24-word tail + 17 complete 64-word blocks + newest 64-word block. */
    static uint32_t p[4096];unsigned cert[64],tail[64];
    for(unsigned trial=0;trial<512;trial++){
        unsigned kind=trial/64,at=1536+trial%64;
        for(unsigned j=0;j<4096;j++)p[j]=pack(53,good(rnd()>>16),good(rnd()>>16));
        if(kind==0)p[at]=pack(21,0,0);
        if(kind==1)p[at]=pack(53,511,0);
        if(kind==2)p[at]=pack(53,512,0);
        if(kind==3)p[at]=pack(53,0,511);
        if(kind==4)p[at]=pack(53,0,512);
        if(kind==5)p[at]=pack(99,0,0);
        if(kind==6)for(unsigned j=at;j<4096;j++)p[j]=pack(79,0,0);
        for(unsigned b=0;b<64;b++){
            unsigned start=128+(trial%4);for(unsigned j=0;j<72;j++)bank[start+j]=pack(99,511,512);
            memcpy(bank+start,p+64*b,64*sizeof(uint32_t));
            init(&e);consume(&e,bank,start,64,trial%8,&vec,&scalar,&physical);cert[b]=finish(&e);
            init(&e);consume(&e,bank,start+40,24,(trial+40)%8,&vec,&scalar,&physical);tail[b]=finish(&e);
            unsigned c=UNKNOWN;
            if(b>=18){c=tail[b-18];for(unsigned j=b-17;j<=b;j++)if(cert[j]!=c)c=UNKNOWN;}
            unsigned end=(b+1)*D,truth=end<L?UNKNOWN:oracle(p+end-L,L);
            assert(c==truth);windows++;accepted+=c!=UNKNOWN;
        }
    }
    printf("seed=6121108 exhaustive=%" PRIu64 " tiles=%" PRIu64 " windows=%" PRIu64 " accepted=%" PRIu64 " logical_vectors=%" PRIu64 " scalar_words=%" PRIu64 " physical_loaded_words=%" PRIu64 " poisoned_lookahead_counterexamples=%" PRIu64 " accumulator_bytes=%zu\n",exhaustive,tiles,windows,accepted,vec,scalar,physical,naive,sizeof(Extrema));
}
